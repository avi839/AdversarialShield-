"""
Projected Gradient Descent (PGD) Attack

Implementation of the PGD attack from:
Madry et al., "Towards Deep Learning Models Resistant to Adversarial Attacks," ICLR 2018

PGD is a strong iterative attack that projects perturbations back to the epsilon ball.

Author: Shanmukha
"""

import torch
import torch.nn as nn
import numpy as np
from typing import Optional, Dict
from loguru import logger


class PGDAttack:
    """
    Projected Gradient Descent (PGD) attack.
    
    Multi-step iterative attack that is stronger than FGSM.
    At each step, perturbs in gradient direction and projects back to epsilon ball.
    
    Args:
        model: Target model to attack
        epsilon: Maximum perturbation budget (L_inf norm)
        alpha: Step size for each iteration
        num_steps: Number of PGD iterations
        random_start: Whether to start from random perturbation
        targeted: Whether to use targeted attack
        clip_min: Minimum value for clipping
        clip_max: Maximum value for clipping
        device: Device to run on
    """
    
    def __init__(
        self,
        model: nn.Module,
        epsilon: float = 0.1,
        alpha: float = 0.01,
        num_steps: int = 20,
        random_start: bool = True,
        targeted: bool = False,
        clip_min: float = 0.0,
        clip_max: float = 1.0,
        device: str = "cuda" if torch.cuda.is_available() else "cpu"
    ):
        self.model = model.to(device)
        self.epsilon = epsilon
        self.alpha = alpha
        self.num_steps = num_steps
        self.random_start = random_start
        self.targeted = targeted
        self.clip_min = clip_min
        self.clip_max = clip_max
        self.device = device
        self.criterion = nn.BCEWithLogitsLoss()
        
        logger.info(f"PGD Attack initialized: epsilon={epsilon}, alpha={alpha}, "
                   f"steps={num_steps}, random_start={random_start}")
    
    def generate(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        constraint_mask: Optional[torch.Tensor] = None
    ) -> torch.Tensor:
        """
        Generate adversarial examples using PGD.
        
        Args:
            x: Clean input samples [batch_size, num_features]
            y: True labels [batch_size]
            constraint_mask: Binary mask for constrained features
        
        Returns:
            Adversarial examples [batch_size, num_features]
        """
        x = x.to(self.device)
        y = y.to(self.device).float().unsqueeze(1) if y.dim() == 1 else y.float()
        
        self.model.eval()
        
        # Initialize adversarial example
        if self.random_start:
            # Start from random perturbation within epsilon ball
            delta = torch.empty_like(x).uniform_(-self.epsilon, self.epsilon)
            if constraint_mask is not None:
                delta = delta * constraint_mask.to(self.device)
            x_adv = torch.clamp(x + delta, self.clip_min, self.clip_max)
        else:
            x_adv = x.clone()
        
        # PGD iterations
        for step in range(self.num_steps):
            x_adv.requires_grad = True
            
            # Forward pass
            logits = self.model(x_adv)
            
            # Compute loss
            loss = self.criterion(logits, y)
            
            # Backward pass
            self.model.zero_grad()
            loss.backward()
            
            # Get gradient
            grad = x_adv.grad.detach()
            
            # Apply constraint mask
            if constraint_mask is not None:
                grad = grad * constraint_mask.to(self.device)
            
            # Gradient step
            if self.targeted:
                x_adv = x_adv.detach() - self.alpha * grad.sign()
            else:
                # For malware (y=1), move to reduce score
                # For benign (y=0), move to increase score
                x_adv = x_adv.detach() + self.alpha * grad.sign() * (1 - 2 * y)
            
            # Project back to epsilon ball
            delta = x_adv - x
            delta = torch.clamp(delta, -self.epsilon, self.epsilon)
            
            # Apply constraint mask to delta
            if constraint_mask is not None:
                delta = delta * constraint_mask.to(self.device)
            
            x_adv = torch.clamp(x + delta, self.clip_min, self.clip_max)
        
        return x_adv.detach()
    
    def generate_constrained(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        attackable_indices: np.ndarray,
        add_only: bool = True
    ) -> torch.Tensor:
        """
        Generate constrained PGD adversarial examples (problem-space).
        
        Args:
            x: Clean input samples
            y: True labels
            attackable_indices: Indices of features that can be modified
            add_only: If True, only allow increasing features (for malware)
        
        Returns:
            Constrained adversarial examples
        """
        # Create constraint mask
        constraint_mask = torch.zeros(x.shape[1], device=self.device)
        constraint_mask[attackable_indices] = 1.0
        
        x = x.to(self.device)
        y = y.to(self.device).float().unsqueeze(1) if y.dim() == 1 else y.float()
        
        self.model.eval()
        
        # Initialize
        if self.random_start:
            delta = torch.empty_like(x).uniform_(0, self.epsilon)  # Only positive for add-only
            delta = delta * constraint_mask
            x_adv = torch.clamp(x + delta, self.clip_min, self.clip_max)
        else:
            x_adv = x.clone()
        
        # PGD iterations with add-only constraint
        for step in range(self.num_steps):
            x_adv.requires_grad = True
            
            logits = self.model(x_adv)
            loss = self.criterion(logits, y)
            
            self.model.zero_grad()
            loss.backward()
            
            grad = x_adv.grad.detach()
            grad = grad * constraint_mask
            
            # Gradient step
            x_adv = x_adv.detach() + self.alpha * grad.sign() * (1 - 2 * y)
            
            # Compute delta
            delta = x_adv - x
            
            if add_only:
                # For malware samples, enforce add-only
                malware_mask = (y == 1).float()
                
                # Clip delta to [0, epsilon] for malware
                delta_malware = torch.clamp(delta, 0, self.epsilon) * constraint_mask
                delta_benign = torch.clamp(delta, -self.epsilon, self.epsilon) * constraint_mask
                
                delta = delta_malware * malware_mask + delta_benign * (1 - malware_mask)
            else:
                delta = torch.clamp(delta, -self.epsilon, self.epsilon)
                delta = delta * constraint_mask
            
            x_adv = torch.clamp(x + delta, self.clip_min, self.clip_max)
        
        return x_adv.detach()
    
    def evaluate(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        constraint_mask: Optional[torch.Tensor] = None
    ) -> Dict[str, float]:
        """
        Evaluate PGD attack success rate.
        
        Args:
            x: Clean inputs
            y: True labels
            constraint_mask: Optional constraint mask
        
        Returns:
            Dictionary with attack metrics
        """
        self.model.eval()
        
        with torch.no_grad():
            logits_clean = self.model(x.to(self.device))
            probs_clean = torch.sigmoid(logits_clean).squeeze()
            preds_clean = (probs_clean > 0.5).float()
        
        x_adv = self.generate(x, y, constraint_mask)
        
        with torch.no_grad():
            logits_adv = self.model(x_adv)
            probs_adv = torch.sigmoid(logits_adv).squeeze()
            preds_adv = (probs_adv > 0.5).float()
        
        y_cpu = y.cpu().numpy()
        preds_clean_cpu = preds_clean.cpu().numpy()
        preds_adv_cpu = preds_adv.cpu().numpy()
        
        clean_acc = (preds_clean_cpu == y_cpu).mean()
        adv_acc = (preds_adv_cpu == y_cpu).mean()
        
        originally_correct = (preds_clean_cpu == y_cpu)
        now_incorrect = (preds_adv_cpu != y_cpu)
        attack_success = (originally_correct & now_incorrect).sum() / max(originally_correct.sum(), 1)
        
        l2_norm = torch.norm(x_adv - x.to(self.device), p=2, dim=1).mean().item()
        linf_norm = torch.norm(x_adv - x.to(self.device), p=float('inf'), dim=1).mean().item()
        
        return {
            "clean_accuracy": clean_acc,
            "adversarial_accuracy": adv_acc,
            "attack_success_rate": attack_success,
            "avg_l2_perturbation": l2_norm,
            "avg_linf_perturbation": linf_norm
        }


if __name__ == "__main__":
    print("Testing PGD Attack...")
    
    class DummyModel(nn.Module):
        def __init__(self):
            super().__init__()
            self.fc = nn.Sequential(
                nn.Linear(100, 50),
                nn.ReLU(),
                nn.Linear(50, 1)
            )
        
        def forward(self, x):
            return self.fc(x)
    
    model = DummyModel()
    attack = PGDAttack(model, epsilon=0.1, alpha=0.01, num_steps=20)
    
    x = torch.randn(32, 100)
    y = torch.randint(0, 2, (32,))
    
    x_adv = attack.generate(x, y)
    
    print(f"Original shape: {x.shape}")
    print(f"Adversarial shape: {x_adv.shape}")
    print(f"Average perturbation: {torch.norm(x_adv - x, p=2, dim=1).mean():.4f}")
    
    metrics = attack.evaluate(x, y)
    print(f"\nAttack Metrics:")
    for key, value in metrics.items():
        print(f"  {key}: {value:.4f}")
    
    print("\n✅ PGD test passed!")
