"""
Constrained Add-Only Attack

Realistic problem-space attack for malware evasion that only adds features.
Based on the threat model where attackers can add padding, imports, sections,
but cannot delete malicious functionality.

References:
- Pierazzi et al., "Intriguing Properties of Adversarial ML Attacks in the Problem Space," IEEE S&P 2020
- Incer et al., "Adversarially Robust Malware Detection Using Monotonic Classification," IWSPA 2018

Author: Shanmukha
"""

import torch
import torch.nn as nn
import numpy as np
from typing import Optional, Dict, List
from loguru import logger


class ConstrainedAddOnlyAttack:
    """
    Constrained add-only attack for malware evasion.
    
    This attack models realistic adversarial capabilities:
    - Can only INCREASE attackable features (add padding, imports, strings)
    - Cannot DECREASE features (cannot remove malicious code)
    - Limited budget (computational/file size constraints)
    
    Args:
        model: Target model to attack
        budget: Maximum number of features to perturb
        max_increase: Maximum increase per feature
        num_steps: Number of optimization steps
        learning_rate: Step size for gradient ascent
        device: Device to run on
    """
    
    def __init__(
        self,
        model: nn.Module,
        budget: int = 20,
        max_increase: float = 1.0,
        num_steps: int = 50,
        learning_rate: float = 0.01,
        device: str = "cuda" if torch.cuda.is_available() else "cpu"
    ):
        self.model = model.to(device)
        self.budget = budget
        self.max_increase = max_increase
        self.num_steps = num_steps
        self.learning_rate = learning_rate
        self.device = device
        self.criterion = nn.BCEWithLogitsLoss()
        
        logger.info(f"Constrained Add-Only Attack initialized: budget={budget}, "
                   f"max_increase={max_increase}, steps={num_steps}")
    
    def generate(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        attackable_indices: np.ndarray
    ) -> torch.Tensor:
        """
        Generate constrained adversarial examples.
        
        Args:
            x: Clean input samples [batch_size, num_features]
            y: True labels [batch_size] (1 = malware, 0 = benign)
            attackable_indices: Indices of features that can be increased
        
        Returns:
            Adversarial examples with only added features
        """
        x = x.to(self.device)
        y = y.to(self.device).float().unsqueeze(1) if y.dim() == 1 else y.float()
        
        self.model.eval()
        batch_size = x.shape[0]
        
        # Initialize perturbation (only positive values)
        delta = torch.zeros_like(x, requires_grad=True)
        
        # Optimizer for delta
        optimizer = torch.optim.Adam([delta], lr=self.learning_rate)
        
        for step in range(self.num_steps):
            optimizer.zero_grad()
            
            # Apply delta (only positive values, only on attackable features)
            delta_positive = torch.relu(delta)  # Ensure positive
            
            # Create mask for attackable indices
            mask = torch.zeros_like(x)
            mask[:, attackable_indices] = 1.0
            
            # Apply constrained perturbation
            x_adv = x + delta_positive * mask
            x_adv = torch.clamp(x_adv, 0, 1)  # Clip to valid range
            
            # Forward pass
            logits = self.model(x_adv)
            
            # Loss: for malware (y=1), minimize logits to evade detection
            # For benign (y=0), maximize logits (but less realistic)
            loss = self.criterion(logits, y)
            
            # For malware, we want to MINIMIZE the malware score
            # So we maximize negative loss
            loss_malware = -loss * y.mean()  # Negative for malware
            loss_benign = loss * (1 - y).mean()  # Positive for benign
            
            total_loss = loss_malware + loss_benign
            
            # Add L1 penalty to enforce sparsity (limited budget)
            l1_penalty = 0.01 * torch.sum(torch.abs(delta_positive * mask))
            
            total_loss = total_loss + l1_penalty
            
            # Backward pass
            total_loss.backward()
            optimizer.step()
        
        # Final adversarial example with budget constraint
        with torch.no_grad():
            delta_positive = torch.relu(delta)
            
            # Enforce budget: only perturb top-k features per sample
            for i in range(batch_size):
                # Get delta for this sample (only attackable features)
                sample_delta = delta_positive[i, attackable_indices].clone()
                
                if sample_delta.sum() > 0:
                    # Select top-k features to perturb
                    top_k_values, top_k_indices = torch.topk(sample_delta, 
                                                             min(self.budget, len(sample_delta)))
                    
                    # Zero out all deltas
                    delta_positive[i, :] = 0
                    
                    # Set only top-k deltas (mapped back to original indices)
                    for j, val in zip(top_k_indices, top_k_values):
                        delta_positive[i, attackable_indices[j]] = min(val.item(), self.max_increase)
            
            # Apply final perturbation
            mask = torch.zeros_like(x)
            mask[:, attackable_indices] = 1.0
            
            x_adv = x + delta_positive * mask
            x_adv = torch.clamp(x_adv, 0, 1)
        
        return x_adv
    
    def generate_greedy(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        attackable_indices: np.ndarray
    ) -> torch.Tensor:
        """
        Greedy version: iteratively add features that maximize evasion.
        
        Args:
            x: Clean input samples
            y: True labels
            attackable_indices: Attackable feature indices
        
        Returns:
            Adversarial examples
        """
        x = x.to(self.device)
        y = y.to(self.device).float().unsqueeze(1) if y.dim() == 1 else y.float()
        
        self.model.eval()
        x_adv = x.clone()
        
        with torch.no_grad():
            # Get initial predictions
            logits_init = self.model(x_adv)
            scores_init = torch.sigmoid(logits_init).squeeze()
        
        # For each sample, greedily add features
        for sample_idx in range(x.shape[0]):
            if y[sample_idx] == 0:  # Skip benign samples
                continue
            
            current_x = x_adv[sample_idx:sample_idx+1].clone()
            current_score = scores_init[sample_idx].item()
            
            # Greedy selection of features to add
            for _ in range(self.budget):
                best_feature = None
                best_score = current_score
                
                # Try each attackable feature
                for feat_idx in attackable_indices:
                    # Try increasing this feature
                    test_x = current_x.clone()
                    test_x[0, feat_idx] = min(test_x[0, feat_idx] + self.max_increase, 1.0)
                    
                    with torch.no_grad():
                        test_logits = self.model(test_x)
                        test_score = torch.sigmoid(test_logits).item()
                    
                    # If this reduces malware score, keep it
                    if test_score < best_score:
                        best_score = test_score
                        best_feature = feat_idx
                
                # Apply best feature modification
                if best_feature is not None:
                    current_x[0, best_feature] = min(current_x[0, best_feature] + self.max_increase, 1.0)
                    current_score = best_score
                else:
                    break  # No improvement possible
            
            x_adv[sample_idx] = current_x[0]
        
        return x_adv
    
    def evaluate(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        attackable_indices: np.ndarray
    ) -> Dict[str, float]:
        """
        Evaluate constrained attack.
        
        Args:
            x: Clean inputs
            y: True labels
            attackable_indices: Attackable feature indices
        
        Returns:
            Dictionary with attack metrics
        """
        self.model.eval()
        
        with torch.no_grad():
            logits_clean = self.model(x.to(self.device))
            probs_clean = torch.sigmoid(logits_clean).squeeze()
            preds_clean = (probs_clean > 0.5).float()
        
        # Generate adversarial examples
        x_adv = self.generate(x, y, attackable_indices)
        
        with torch.no_grad():
            logits_adv = self.model(x_adv)
            probs_adv = torch.sigmoid(logits_adv).squeeze()
            preds_adv = (probs_adv > 0.5).float()
        
        y_cpu = y.cpu().numpy()
        preds_clean_cpu = preds_clean.cpu().numpy()
        preds_adv_cpu = preds_adv.cpu().numpy()
        
        clean_acc = (preds_clean_cpu == y_cpu).mean()
        adv_acc = (preds_adv_cpu == y_cpu).mean()
        
        # Attack success (only on malware samples)
        malware_mask = (y_cpu == 1)
        if malware_mask.sum() > 0:
            malware_clean_correct = (preds_clean_cpu[malware_mask] == 1).sum()
            malware_adv_incorrect = (preds_adv_cpu[malware_mask] == 0).sum()
            attack_success = malware_adv_incorrect / max(malware_clean_correct, 1)
        else:
            attack_success = 0.0
        
        # Compute actual features modified
        delta = (x_adv - x.to(self.device)).cpu().numpy()
        features_modified = (delta > 0).sum(axis=1).mean()
        avg_increase = delta[delta > 0].mean() if (delta > 0).any() else 0.0
        
        return {
            "clean_accuracy": clean_acc,
            "adversarial_accuracy": adv_acc,
            "attack_success_rate": attack_success,
            "avg_features_modified": features_modified,
            "avg_feature_increase": avg_increase,
            "malware_evasion_rate": attack_success  # Same as attack success for malware
        }


if __name__ == "__main__":
    print("Testing Constrained Add-Only Attack...")
    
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
    attack = ConstrainedAddOnlyAttack(model, budget=10, max_increase=0.5, num_steps=30)
    
    x = torch.randn(32, 100).clamp(0, 1)
    y = torch.ones(32)  # All malware
    attackable_indices = np.arange(50)  # First 50 features are attackable
    
    x_adv = attack.generate(x, y, attackable_indices)
    
    print(f"Original shape: {x.shape}")
    print(f"Adversarial shape: {x_adv.shape}")
    
    delta = x_adv - x
    print(f"Features modified: {(delta > 0).sum(dim=1).float().mean():.2f}")
    print(f"Average increase: {delta[delta > 0].mean():.4f}")
    
    metrics = attack.evaluate(x, y, attackable_indices)
    print(f"\nAttack Metrics:")
    for key, value in metrics.items():
        print(f"  {key}: {value:.4f}")
    
    print("\n✅ Constrained attack test passed!")
