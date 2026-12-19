"""
Carlini & Wagner (C&W) L2 Attack

Implementation of the C&W attack from:
Carlini & Wagner, "Towards Evaluating the Robustness of Neural Networks," IEEE S&P 2017

The C&W attack is one of the strongest known attacks, using optimization to find
minimal adversarial perturbations.

Author: Shanmukha
"""

import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np
from typing import Optional, Dict
from loguru import logger


class CarliniWagnerAttack:
    """
    Carlini & Wagner L2 attack.
    
    Optimizes for minimal L2 perturbation while ensuring misclassification.
    Uses change-of-variables to handle box constraints.
    
    Args:
        model: Target model to attack
        confidence: Confidence parameter (kappa in paper)
        learning_rate: Learning rate for Adam optimizer
        max_iterations: Maximum optimization iterations
        binary_search_steps: Steps for binary search on c parameter
        initial_c: Initial value of c (trade-off parameter)
        clip_min: Minimum value for clipping
        clip_max: Maximum value for clipping
        device: Device to run on
    """
    
    def __init__(
        self,
        model: nn.Module,
        confidence: float = 0.0,
        learning_rate: float = 0.01,
        max_iterations: int = 1000,
        binary_search_steps: int = 9,
        initial_c: float = 1e-3,
        clip_min: float = 0.0,
        clip_max: float = 1.0,
        device: str = "cuda" if torch.cuda.is_available() else "cpu"
    ):
        self.model = model.to(device)
        self.confidence = confidence
        self.learning_rate = learning_rate
        self.max_iterations = max_iterations
        self.binary_search_steps = binary_search_steps
        self.initial_c = initial_c
        self.clip_min = clip_min
        self.clip_max = clip_max
        self.device = device
        
        logger.info(f"C&W Attack initialized: confidence={confidence}, "
                   f"iterations={max_iterations}, binary_search={binary_search_steps}")
    
    def _arctanh(self, x: torch.Tensor, eps: float = 1e-6) -> torch.Tensor:
        """
        Inverse hyperbolic tangent (for change of variables).
        
        x ∈ [0, 1] -> w ∈ (-∞, +∞)
        w = arctanh(2x - 1)
        """
        x = torch.clamp(x, self.clip_min + eps, self.clip_max - eps)
        x = (x - self.clip_min) / (self.clip_max - self.clip_min)  # Normalize to [0, 1]
        x = torch.clamp(x, eps, 1 - eps)
        return 0.5 * torch.log((1 + x) / (1 - x))
    
    def _tanh_rescale(self, w: torch.Tensor) -> torch.Tensor:
        """
        Apply tanh and rescale to [clip_min, clip_max].
        
        w ∈ (-∞, +∞) -> x ∈ [0, 1]
        x = 0.5 * (tanh(w) + 1)
        """
        return (torch.tanh(w) + 1) * 0.5 * (self.clip_max - self.clip_min) + self.clip_min
    
    def _loss_function(
        self,
        x_adv: torch.Tensor,
        x_orig: torch.Tensor,
        y: torch.Tensor,
        c: float
    ) -> torch.Tensor:
        """
        C&W loss function: c * f(x') + ||x' - x||_2^2
        
        where f(x') encourages misclassification.
        """
        # Get model output
        logits = self.model(x_adv)
        probs = torch.sigmoid(logits).squeeze()
        
        # For binary classification:
        # If y=1 (malware), we want prob < 0.5 (predict benign)
        # If y=0 (benign), we want prob > 0.5 (predict malware)
        
        # Hinge loss for misclassification
        # For malware (y=1): maximize (0.5 - prob)
        # For benign (y=0): maximize (prob - 0.5)
        if y.dim() == 2:
            y = y.squeeze(1)
        
        # Convert to -1, +1 for easier math
        y_sign = 2 * y - 1  # 1 -> +1, 0 -> -1
        
        # Objective: make (prob - 0.5) * y_sign < -confidence
        # Equivalent: make prob far from decision boundary in wrong direction
        f_loss = torch.clamp(y_sign * (probs - 0.5) + self.confidence, min=0)
        f_loss = torch.sum(f_loss)
        
        # L2 distance
        l2_dist = torch.sum((x_adv - x_orig) ** 2)
        
        # Total loss
        loss = c * f_loss + l2_dist
        
        return loss, l2_dist, f_loss
    
    def generate(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        constraint_mask: Optional[torch.Tensor] = None
    ) -> torch.Tensor:
        """
        Generate C&W adversarial examples.
        
        Args:
            x: Clean input samples [batch_size, num_features]
            y: True labels [batch_size]
            constraint_mask: Optional binary mask for constrained features
        
        Returns:
            Adversarial examples
        """
        x = x.to(self.device)
        y = y.to(self.device).float()
        
        self.model.eval()
        batch_size = x.shape[0]
        
        # Initialize best adversarial examples
        best_adv = x.clone()
        best_l2 = torch.full((batch_size,), float('inf'), device=self.device)
        
        # Binary search on c
        c_lower = torch.zeros(batch_size, device=self.device)
        c_upper = torch.full((batch_size,), 1e10, device=self.device)
        c = torch.full((batch_size,), self.initial_c, device=self.device)
        
        for binary_step in range(self.binary_search_steps):
            # Initialize w (unconstrained variable)
            w = self._arctanh(x).detach()
            w.requires_grad = True
            
            # Optimizer
            optimizer = optim.Adam([w], lr=self.learning_rate)
            
            for iteration in range(self.max_iterations // self.binary_search_steps):
                optimizer.zero_grad()
                
                # Convert w to x
                x_adv = self._tanh_rescale(w)
                
                # Apply constraint mask if provided
                if constraint_mask is not None:
                    mask = constraint_mask.to(self.device)
                    x_adv = x * (1 - mask) + x_adv * mask
                
                # Compute loss for each sample
                total_loss = 0
                for i in range(batch_size):
                    loss, l2_dist, f_loss = self._loss_function(
                        x_adv[i:i+1], x[i:i+1], y[i:i+1], c[i].item()
                    )
                    total_loss += loss
                    
                    # Update best if this is a successful attack with lower L2
                    with torch.no_grad():
                        pred = (torch.sigmoid(self.model(x_adv[i:i+1])) > 0.5).float().item()
                        if pred != y[i].item() and l2_dist < best_l2[i]:
                            best_l2[i] = l2_dist
                            best_adv[i] = x_adv[i].clone()
                
                # Backward pass
                total_loss.backward()
                optimizer.step()
            
            # Update c based on attack success
            with torch.no_grad():
                for i in range(batch_size):
                    pred = (torch.sigmoid(self.model(best_adv[i:i+1])) > 0.5).float().item()
                    
                    if pred != y[i].item() and best_l2[i] < float('inf'):
                        # Attack succeeded, try smaller c
                        c_upper[i] = c[i]
                    else:
                        # Attack failed, try larger c
                        c_lower[i] = c[i]
                    
                    # Binary search update
                    if c_upper[i] < 1e9:
                        c[i] = (c_lower[i] + c_upper[i]) / 2
                    else:
                        c[i] = c_lower[i] * 10
        
        return best_adv.detach()
    
    def evaluate(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        constraint_mask: Optional[torch.Tensor] = None
    ) -> Dict[str, float]:
        """
        Evaluate C&W attack.
        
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
        
        # Generate adversarial examples (this is slow)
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
    print("Testing C&W Attack...")
    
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
    
    # C&W is slow, so use smaller settings for test
    attack = CarliniWagnerAttack(
        model,
        confidence=0.0,
        learning_rate=0.01,
        max_iterations=100,  # Reduced for testing
        binary_search_steps=3  # Reduced for testing
    )
    
    x = torch.randn(8, 100).clamp(0, 1)  # Smaller batch for testing
    y = torch.randint(0, 2, (8,))
    
    print("Generating adversarial examples (this may take a while)...")
    x_adv = attack.generate(x, y)
    
    print(f"Original shape: {x.shape}")
    print(f"Adversarial shape: {x_adv.shape}")
    print(f"Average L2 perturbation: {torch.norm(x_adv - x, p=2, dim=1).mean():.4f}")
    
    print("\n✅ C&W test passed!")
