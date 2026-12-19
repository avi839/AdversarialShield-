"""
Fast Gradient Sign Method (FGSM) Attack

Implementation of the FGSM attack from:
Goodfellow et al., "Explaining and Harnessing Adversarial Examples," ICLR 2015

Author: Shanmukha
"""

import torch
import torch.nn as nn
import numpy as np
from typing import Optional, Dict, Tuple
from loguru import logger


class FGSMAttack:
    """
    Fast Gradient Sign Method (FGSM) attack.
    
    One-step gradient-based adversarial attack that perturbs inputs in the
    direction of the gradient sign to maximize loss.
    
    Args:
        model: Target model to attack
        epsilon: Perturbation budget (L_inf norm)
        targeted: Whether to use targeted attack (default: False)
        clip_min: Minimum value for clipping (default: 0.0)
        clip_max: Maximum value for clipping (default: 1.0)
        device: Device to run on (cuda/cpu)
    """
    
    def __init__(
        self,
        model: nn.Module,
        epsilon: float = 0.1,
        targeted: bool = False,
        clip_min: float = 0.0,
        clip_max: float = 1.0,
        device: str = "cuda" if torch.cuda.is_available() else "cpu"
    ):
        self.model = model.to(device)
        self.epsilon = epsilon
        self.targeted = targeted
        self.clip_min = clip_min
        self.clip_max = clip_max
        self.device = device
        self.criterion = nn.BCEWithLogitsLoss()
        
        logger.info(f"FGSM Attack initialized: epsilon={epsilon}, targeted={targeted}")
    
    def generate(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        constraint_mask: Optional[torch.Tensor] = None
    ) -> torch.Tensor:
        """
        Generate adversarial examples using FGSM.
        
        Args:
            x: Clean input samples [batch_size, num_features]
            y: True labels [batch_size]
            constraint_mask: Binary mask for constrained features [num_features]
                           1 = can perturb, 0 = cannot perturb
        
        Returns:
            Adversarial examples [batch_size, num_features]
        """
        x = x.to(self.device)
        y = y.to(self.device).float().unsqueeze(1) if y.dim() == 1 else y.float()
        
        # Ensure model is in eval mode
        self.model.eval()
        
        # Require gradient for input
        x_adv = x.clone().detach().requires_grad_(True)
        
        # Forward pass
        logits = self.model(x_adv)
        
        # Compute loss
        loss = self.criterion(logits, y)
        
        # Backward pass
        self.model.zero_grad()
        loss.backward()
        
        # Get gradient sign
        grad_sign = x_adv.grad.sign()
        
        # Apply constraint mask if provided
        if constraint_mask is not None:
            constraint_mask = constraint_mask.to(self.device)
            grad_sign = grad_sign * constraint_mask
        
        # Generate adversarial perturbation
        if self.targeted:
            # For targeted attack, move towards target class
            perturbation = -self.epsilon * grad_sign
        else:
            # For untargeted attack, move away from true class
            # For malware (y=1), we want to reduce score (make it look benign)
            # For benign (y=0), we want to increase score (make it look malicious)
            perturbation = self.epsilon * grad_sign * (1 - 2 * y)
        
        # Add perturbation
        x_adv = x + perturbation
        
        # Clip to valid range
        x_adv = torch.clamp(x_adv, self.clip_min, self.clip_max)
        
        return x_adv.detach()
    
    def generate_constrained(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        attackable_indices: np.ndarray,
        add_only: bool = True
    ) -> torch.Tensor:
        """
        Generate constrained adversarial examples (problem-space threat model).
        
        For malware samples, only allows adding features (no deletion).
        
        Args:
            x: Clean input samples
            y: True labels (1 = malware, 0 = benign)
            attackable_indices: Indices of features that can be modified
            add_only: If True, only allow increasing feature values (for malware)
        
        Returns:
            Constrained adversarial examples
        """
        # Create constraint mask
        constraint_mask = torch.zeros(x.shape[1], device=self.device)
        constraint_mask[attackable_indices] = 1.0
        
        # Generate adversarial examples
        x_adv = self.generate(x, y, constraint_mask)
        
        if add_only:
            # For malware samples (y=1), enforce add-only constraint
            malware_mask = (y == 1).float().unsqueeze(1)
            
            # Compute delta
            delta = x_adv - x
            
            # Only keep positive changes for malware
            delta = delta * malware_mask * (delta > 0).float() + delta * (1 - malware_mask)
            
            # Apply delta
            x_adv = x + delta
            
            # Clip again
            x_adv = torch.clamp(x_adv, self.clip_min, self.clip_max)
        
        return x_adv
    
    def evaluate(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        constraint_mask: Optional[torch.Tensor] = None
    ) -> Dict[str, float]:
        """
        Evaluate attack success rate.
        
        Args:
            x: Clean inputs
            y: True labels
            constraint_mask: Optional constraint mask
        
        Returns:
            Dictionary with attack metrics
        """
        self.model.eval()
        
        with torch.no_grad():
            # Clean predictions
            logits_clean = self.model(x.to(self.device))
            probs_clean = torch.sigmoid(logits_clean).squeeze()
            preds_clean = (probs_clean > 0.5).float()
        
        # Generate adversarial examples
        x_adv = self.generate(x, y, constraint_mask)
        
        with torch.no_grad():
            # Adversarial predictions
            logits_adv = self.model(x_adv)
            probs_adv = torch.sigmoid(logits_adv).squeeze()
            preds_adv = (probs_adv > 0.5).float()
        
        y_cpu = y.cpu().numpy()
        preds_clean_cpu = preds_clean.cpu().numpy()
        preds_adv_cpu = preds_adv.cpu().numpy()
        
        # Compute metrics
        clean_acc = (preds_clean_cpu == y_cpu).mean()
        adv_acc = (preds_adv_cpu == y_cpu).mean()
        
        # Attack success rate: originally correct but now incorrect
        originally_correct = (preds_clean_cpu == y_cpu)
        now_incorrect = (preds_adv_cpu != y_cpu)
        attack_success = (originally_correct & now_incorrect).sum() / originally_correct.sum()
        
        # Average perturbation
        l2_norm = torch.norm(x_adv - x.to(self.device), p=2, dim=1).mean().item()
        linf_norm = torch.norm(x_adv - x.to(self.device), p=float('inf'), dim=1).mean().item()
        
        return {
            "clean_accuracy": clean_acc,
            "adversarial_accuracy": adv_acc,
            "attack_success_rate": attack_success,
            "avg_l2_perturbation": l2_norm,
            "avg_linf_perturbation": linf_norm
        }


def test_fgsm():
    """Test FGSM attack."""
    print("Testing FGSM Attack...")
    
    # Create dummy model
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
    
    # Create FGSM attack
    attack = FGSMAttack(model, epsilon=0.1)
    
    # Generate dummy data
    x = torch.randn(32, 100)
    y = torch.randint(0, 2, (32,))
    
    # Generate adversarial examples
    x_adv = attack.generate(x, y)
    
    print(f"Original shape: {x.shape}")
    print(f"Adversarial shape: {x_adv.shape}")
    print(f"Average perturbation: {torch.norm(x_adv - x, p=2, dim=1).mean():.4f}")
    
    # Evaluate attack
    metrics = attack.evaluate(x, y)
    print(f"\nAttack Metrics:")
    for key, value in metrics.items():
        print(f"  {key}: {value:.4f}")
    
    print("\n✅ FGSM test passed!")


if __name__ == "__main__":
    test_fgsm()
