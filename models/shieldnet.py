"""
ShieldNet: Relaxed-Monotonic Adversarial Neural Network

A neural network with:
1. Monotonic branch on attackable features (M) with non-negative weights
2. Free branch on protected features (F)
3. Controlled relaxation via epsilon parameter
4. Joint adversarial training

Author: Shanmukha
"""

import torch
import torch.nn as nn
import torch.nn.functional as F
import numpy as np
from typing import List, Tuple, Dict, Optional


class MonotonicLayer(nn.Module):
    """
    A fully connected layer with non-negative weights using softplus reparametrization.
    w_effective = softplus(w_raw) = log(1 + exp(w_raw))
    """
    
    def __init__(self, in_features: int, out_features: int, epsilon: float = 0.0):
        super().__init__()
        self.in_features = in_features
        self.out_features = out_features
        self.epsilon = epsilon
        
        # Raw weights (can be negative)
        self.weight_raw = nn.Parameter(torch.randn(out_features, in_features) * 0.1)
        self.bias = nn.Parameter(torch.zeros(out_features))
        
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Forward pass with non-negative weights (or bounded negative with epsilon).
        
        Args:
            x: Input tensor [batch_size, in_features]
            
        Returns:
            Output tensor [batch_size, out_features]
        """
        if self.epsilon == 0.0:
            # Strictly non-negative: w = softplus(w_raw)
            weight_effective = F.softplus(self.weight_raw)
        else:
            # Relaxed: allow small negative weights bounded by epsilon
            # w = softplus(w_raw) - epsilon
            weight_effective = F.softplus(self.weight_raw) - self.epsilon
        
        return F.linear(x, weight_effective, self.bias)
    
    def get_negative_weight_violation(self) -> torch.Tensor:
        """
        Compute the total negative weight budget used.
        This can be used as a regularization term.
        """
        if self.epsilon == 0.0:
            return torch.tensor(0.0)
        
        weight_effective = F.softplus(self.weight_raw) - self.epsilon
        negative_weights = torch.clamp(weight_effective, max=0.0)
        return torch.sum(torch.abs(negative_weights))


class MonotonicBranch(nn.Module):
    """
    Neural network branch with monotonic constraints on attackable features.
    All layers use non-negative weights (or bounded negative with epsilon).
    """
    
    def __init__(
        self,
        in_features: int,
        hidden_dims: List[int],
        epsilon: float = 0.0,
        dropout: float = 0.3
    ):
        super().__init__()
        self.in_features = in_features
        self.hidden_dims = hidden_dims
        self.epsilon = epsilon
        
        layers = []
        prev_dim = in_features
        
        for i, hidden_dim in enumerate(hidden_dims):
            # Monotonic layer with non-negative weights
            layers.append(MonotonicLayer(prev_dim, hidden_dim, epsilon=epsilon))
            layers.append(nn.ReLU())
            
            if dropout > 0 and i < len(hidden_dims) - 1:
                layers.append(nn.Dropout(dropout))
            
            prev_dim = hidden_dim
        
        self.network = nn.Sequential(*layers)
        self.out_features = prev_dim
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.network(x)
    
    def get_negative_weight_violation(self) -> torch.Tensor:
        """Get total negative weight violation across all layers."""
        total_violation = 0.0
        for module in self.network.modules():
            if isinstance(module, MonotonicLayer):
                total_violation += module.get_negative_weight_violation()
        return total_violation


class FreeBranch(nn.Module):
    """
    Standard neural network branch for protected features.
    No monotonicity constraints.
    """
    
    def __init__(
        self,
        in_features: int,
        hidden_dims: List[int],
        dropout: float = 0.3
    ):
        super().__init__()
        self.in_features = in_features
        self.hidden_dims = hidden_dims
        
        layers = []
        prev_dim = in_features
        
        for i, hidden_dim in enumerate(hidden_dims):
            layers.append(nn.Linear(prev_dim, hidden_dim))
            layers.append(nn.ReLU())
            
            if dropout > 0 and i < len(hidden_dims) - 1:
                layers.append(nn.Dropout(dropout))
            
            prev_dim = hidden_dim
        
        self.network = nn.Sequential(*layers)
        self.out_features = prev_dim
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.network(x)


class ShieldNet(nn.Module):
    """
    ShieldNet: Relaxed-Monotonic Adversarial Neural Network
    
    Architecture:
    1. Split input into attackable (M) and protected (F) features
    2. Monotonic branch processes M with non-negative weights
    3. Free branch processes F without constraints
    4. Fusion layer combines both branches
    5. Output layer for binary classification
    
    Args:
        num_attackable_features: Number of features in group M
        num_protected_features: Number of features in group F
        monotonic_hidden_dims: Hidden layer dimensions for monotonic branch
        free_hidden_dims: Hidden layer dimensions for free branch
        fusion_hidden_dims: Hidden layer dimensions after fusion
        epsilon: Relaxation parameter (0 = strictly non-negative)
        dropout: Dropout probability
    """
    
    def __init__(
        self,
        num_attackable_features: int,
        num_protected_features: int,
        monotonic_hidden_dims: List[int] = [256, 128],
        free_hidden_dims: List[int] = [256, 128],
        fusion_hidden_dims: List[int] = [128, 64],
        epsilon: float = 0.1,
        dropout: float = 0.3
    ):
        super().__init__()
        
        self.num_attackable_features = num_attackable_features
        self.num_protected_features = num_protected_features
        self.epsilon = epsilon
        
        # Monotonic branch for attackable features
        self.monotonic_branch = MonotonicBranch(
            in_features=num_attackable_features,
            hidden_dims=monotonic_hidden_dims,
            epsilon=epsilon,
            dropout=dropout
        )
        
        # Free branch for protected features
        self.free_branch = FreeBranch(
            in_features=num_protected_features,
            hidden_dims=free_hidden_dims,
            dropout=dropout
        )
        
        # Fusion layers
        fusion_input_dim = self.monotonic_branch.out_features + self.free_branch.out_features
        
        fusion_layers = []
        prev_dim = fusion_input_dim
        
        for i, hidden_dim in enumerate(fusion_hidden_dims):
            fusion_layers.append(nn.Linear(prev_dim, hidden_dim))
            fusion_layers.append(nn.ReLU())
            
            if dropout > 0 and i < len(fusion_hidden_dims) - 1:
                fusion_layers.append(nn.Dropout(dropout))
            
            prev_dim = hidden_dim
        
        self.fusion = nn.Sequential(*fusion_layers)
        
        # Output layer
        self.output = nn.Linear(prev_dim, 1)
    
    def forward(
        self,
        x: torch.Tensor,
        attackable_indices: Optional[torch.Tensor] = None,
        protected_indices: Optional[torch.Tensor] = None
    ) -> torch.Tensor:
        """
        Forward pass.
        
        Args:
            x: Input tensor [batch_size, num_features]
            attackable_indices: Indices of attackable features
            protected_indices: Indices of protected features
            
        Returns:
            Logits [batch_size, 1]
        """
        # Split features
        if attackable_indices is not None:
            x_attackable = x[:, attackable_indices]
        else:
            x_attackable = x[:, :self.num_attackable_features]
        
        if protected_indices is not None:
            x_protected = x[:, protected_indices]
        else:
            x_protected = x[:, self.num_attackable_features:]
        
        # Process through branches
        mono_out = self.monotonic_branch(x_attackable)
        free_out = self.free_branch(x_protected)
        
        # Fuse
        fused = torch.cat([mono_out, free_out], dim=1)
        fused = self.fusion(fused)
        
        # Output
        logits = self.output(fused)
        
        return logits
    
    def predict_proba(
        self,
        x: torch.Tensor,
        attackable_indices: Optional[torch.Tensor] = None,
        protected_indices: Optional[torch.Tensor] = None
    ) -> torch.Tensor:
        """
        Predict probabilities.
        
        Returns:
            Probabilities [batch_size, 1] for malicious class
        """
        logits = self.forward(x, attackable_indices, protected_indices)
        probs = torch.sigmoid(logits)
        return probs
    
    def predict(
        self,
        x: torch.Tensor,
        threshold: float = 0.5,
        attackable_indices: Optional[torch.Tensor] = None,
        protected_indices: Optional[torch.Tensor] = None
    ) -> torch.Tensor:
        """
        Predict binary labels.
        
        Returns:
            Binary predictions [batch_size]
        """
        probs = self.predict_proba(x, attackable_indices, protected_indices)
        return (probs > threshold).long().squeeze()
    
    def get_negative_weight_violation(self) -> torch.Tensor:
        """
        Get total negative weight violation (for regularization).
        """
        return self.monotonic_branch.get_negative_weight_violation()
    
    def compute_robustness_bound(
        self,
        perturbation_budget: float
    ) -> float:
        """
        Compute theoretical upper bound on score reduction from add-only attack.
        
        For linear case: max_reduction <= epsilon * perturbation_budget
        For deep network: this is an empirical approximation.
        
        Args:
            perturbation_budget: L1 norm of perturbation on attackable features
            
        Returns:
            Upper bound on score reduction
        """
        # This is a simplified bound; real bound depends on network depth
        # and activation functions
        return self.epsilon * perturbation_budget


class ShieldNetTrainer:
    """
    Trainer for ShieldNet with adversarial training.
    """
    
    def __init__(
        self,
        model: ShieldNet,
        device: str = "cuda" if torch.cuda.is_available() else "cpu",
        learning_rate: float = 0.001,
        weight_decay: float = 1e-4,
        monotonic_penalty: float = 0.01
    ):
        self.model = model.to(device)
        self.device = device
        self.monotonic_penalty = monotonic_penalty
        
        self.optimizer = torch.optim.Adam(
            model.parameters(),
            lr=learning_rate,
            weight_decay=weight_decay
        )
        
        self.criterion = nn.BCEWithLogitsLoss()
    
    def train_epoch(
        self,
        train_loader: torch.utils.data.DataLoader,
        attackable_indices: np.ndarray,
        protected_indices: np.ndarray,
        adversarial_ratio: float = 0.5,
        attack_epsilon: float = 0.1
    ) -> Dict[str, float]:
        """
        Train for one epoch with adversarial training.
        
        Args:
            train_loader: DataLoader for training data
            attackable_indices: Indices of attackable features
            protected_indices: Indices of protected features
            adversarial_ratio: Fraction of adversarial examples
            attack_epsilon: Epsilon for FGSM attack
            
        Returns:
            Dictionary of training metrics
        """
        self.model.train()
        
        total_loss = 0.0
        total_correct = 0
        total_samples = 0
        
        attackable_tensor = torch.tensor(attackable_indices, dtype=torch.long)
        protected_tensor = torch.tensor(protected_indices, dtype=torch.long)
        
        for batch_x, batch_y in train_loader:
            batch_x = batch_x.to(self.device)
            batch_y = batch_y.to(self.device).float().unsqueeze(1)
            
            # Split batch into clean and adversarial
            batch_size = batch_x.shape[0]
            num_adv = int(batch_size * adversarial_ratio)
            
            if num_adv > 0:
                # Generate adversarial examples using FGSM
                adv_x = self._fgsm_attack(
                    batch_x[:num_adv],
                    batch_y[:num_adv],
                    attackable_tensor,
                    protected_tensor,
                    epsilon=attack_epsilon
                )
                
                # Combine clean and adversarial
                combined_x = torch.cat([batch_x[num_adv:], adv_x], dim=0)
                combined_y = batch_y
            else:
                combined_x = batch_x
                combined_y = batch_y
            
            # Forward pass
            self.optimizer.zero_grad()
            logits = self.model(combined_x, attackable_tensor, protected_tensor)
            
            # Loss
            loss = self.criterion(logits, combined_y)
            
            # Add monotonic penalty (regularization on negative weights)
            if self.monotonic_penalty > 0:
                neg_weight_violation = self.model.get_negative_weight_violation()
                loss += self.monotonic_penalty * neg_weight_violation
            
            # Backward pass
            loss.backward()
            self.optimizer.step()
            
            # Metrics
            total_loss += loss.item() * batch_size
            predictions = (torch.sigmoid(logits) > 0.5).long()
            total_correct += (predictions == combined_y.long()).sum().item()
            total_samples += batch_size
        
        return {
            "loss": total_loss / total_samples,
            "accuracy": total_correct / total_samples
        }
    
    def _fgsm_attack(
        self,
        x: torch.Tensor,
        y: torch.Tensor,
        attackable_indices: torch.Tensor,
        protected_indices: torch.Tensor,
        epsilon: float
    ) -> torch.Tensor:
        """
        Generate adversarial examples using FGSM constrained to attackable features.
        
        For malware (y=1), we want to reduce the malware score (make it look benign).
        For benign (y=0), we want to increase the malware score (make it look malicious).
        """
        x_adv = x.clone().detach().requires_grad_(True)
        
        logits = self.model(x_adv, attackable_indices, protected_indices)
        loss = self.criterion(logits, y)
        
        loss.backward()
        
        # Gradient sign
        grad_sign = x_adv.grad.sign()
        
        # Perturbation: only on attackable features
        perturbation = torch.zeros_like(x)
        perturbation[:, attackable_indices] = epsilon * grad_sign[:, attackable_indices]
        
        # For malware (y=1), subtract perturbation to reduce score
        # For benign (y=0), add perturbation to increase score
        x_adv = x - perturbation * y + perturbation * (1 - y)
        
        # Constrain: only increase attackable features (add-only attack for malware)
        # For malware samples, ensure we only add, not subtract
        mask_malware = (y == 1).squeeze()
        if mask_malware.any():
            delta = x_adv[mask_malware] - x[mask_malware]
            delta[:, attackable_indices] = torch.clamp(delta[:, attackable_indices], min=0)
            x_adv[mask_malware] = x[mask_malware] + delta
        
        # Clip to valid range [0, 1] assuming normalized features
        x_adv = torch.clamp(x_adv, 0, 1)
        
        return x_adv.detach()
    
    def evaluate(
        self,
        test_loader: torch.utils.data.DataLoader,
        attackable_indices: np.ndarray,
        protected_indices: np.ndarray
    ) -> Dict[str, float]:
        """
        Evaluate model on test set.
        """
        self.model.eval()
        
        all_preds = []
        all_labels = []
        all_probs = []
        
        attackable_tensor = torch.tensor(attackable_indices, dtype=torch.long)
        protected_tensor = torch.tensor(protected_indices, dtype=torch.long)
        
        with torch.no_grad():
            for batch_x, batch_y in test_loader:
                batch_x = batch_x.to(self.device)
                batch_y = batch_y.to(self.device)
                
                logits = self.model(batch_x, attackable_tensor, protected_tensor)
                probs = torch.sigmoid(logits).squeeze()
                preds = (probs > 0.5).long()
                
                all_preds.append(preds.cpu().numpy())
                all_labels.append(batch_y.cpu().numpy())
                all_probs.append(probs.cpu().numpy())
        
        all_preds = np.concatenate(all_preds)
        all_labels = np.concatenate(all_labels)
        all_probs = np.concatenate(all_probs)
        
        from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score
        
        return {
            "accuracy": accuracy_score(all_labels, all_preds),
            "precision": precision_score(all_labels, all_preds, zero_division=0),
            "recall": recall_score(all_labels, all_preds, zero_division=0),
            "f1": f1_score(all_labels, all_preds, zero_division=0),
            "roc_auc": roc_auc_score(all_labels, all_probs)
        }


if __name__ == "__main__":
    # Test ShieldNet
    print("Testing ShieldNet...")
    
    # Create model
    model = ShieldNet(
        num_attackable_features=100,
        num_protected_features=200,
        monotonic_hidden_dims=[256, 128],
        free_hidden_dims=[256, 128],
        fusion_hidden_dims=[128, 64],
        epsilon=0.1,
        dropout=0.3
    )
    
    print(f"Model created: {model}")
    print(f"Total parameters: {sum(p.numel() for p in model.parameters()):,}")
    
    # Test forward pass
    batch_x = torch.randn(32, 300)  # 100 attackable + 200 protected
    logits = model(batch_x)
    print(f"Forward pass successful. Output shape: {logits.shape}")
    
    # Test robustness bound
    bound = model.compute_robustness_bound(perturbation_budget=10.0)
    print(f"Robustness bound for budget 10.0: {bound:.4f}")
    
    print("\nShieldNet test complete!")
