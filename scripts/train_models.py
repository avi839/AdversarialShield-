"""
Model Training Script for AdversarialShield

Trains all models in the model zoo:
1. Logistic Regression
2. Random Forest
3. XGBoost
4. MLP (PyTorch)
5. Adversarially Trained MLP
6. Monotonic XGBoost
7. ShieldNet

Author: Shanmukha
"""

import os
import sys
import numpy as np
import pandas as pd
from pathlib import Path
from typing import Dict, Tuple, Any
import yaml
import pickle
from loguru import logger
from tqdm import tqdm
import json

# ML libraries
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix
import xgboost as xgb

# PyTorch
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader, TensorDataset

# Add project root to path
PROJECT_ROOT = Path(__file__).parent.parent
sys.path.append(str(PROJECT_ROOT))

# Import ShieldNet
from models.shieldnet import ShieldNet, ShieldNetTrainer


def setup_logging():
    """Setup logging configuration."""
    log_dir = PROJECT_ROOT / "logs"
    log_dir.mkdir(exist_ok=True)
    
    logger.add(
        log_dir / "train_models.log",
        rotation="10 MB",
        level="INFO",
        format="{time:YYYY-MM-DD HH:mm:ss} | {level: <8} | {message}"
    )


def load_config() -> Dict:
    """Load configuration."""
    config_path = PROJECT_ROOT / "config" / "config.yaml"
    with open(config_path, 'r') as f:
        config = yaml.safe_load(f)
    return config


def load_data() -> Tuple:
    """Load preprocessed data."""
    logger.info("Loading preprocessed data...")
    
    data_dir = PROJECT_ROOT / "data"
    
    X_train = np.load(data_dir / "X_train.npy")
    X_val = np.load(data_dir / "X_val.npy")
    X_test = np.load(data_dir / "X_test.npy")
    y_train = np.load(data_dir / "y_train.npy")
    y_val = np.load(data_dir / "y_val.npy")
    y_test = np.load(data_dir / "y_test.npy")
    
    features_dir = PROJECT_ROOT / "features"
    with open(features_dir / "feature_groups.pkl", 'rb') as f:
        feature_groups = pickle.load(f)
    
    logger.info(f"Data loaded: Train={X_train.shape}, Val={X_val.shape}, Test={X_test.shape}")
    
    return X_train, X_val, X_test, y_train, y_val, y_test, feature_groups


def evaluate_model(y_true: np.ndarray, y_pred: np.ndarray, y_prob: np.ndarray = None) -> Dict:
    """Compute evaluation metrics."""
    metrics = {
        "accuracy": accuracy_score(y_true, y_pred),
        "precision": precision_score(y_true, y_pred, zero_division=0),
        "recall": recall_score(y_true, y_pred, zero_division=0),
        "f1": f1_score(y_true, y_pred, zero_division=0)
    }
    
    if y_prob is not None:
        metrics["roc_auc"] = roc_auc_score(y_true, y_prob)
    
    return metrics


def train_logistic_regression(X_train, y_train, X_test, y_test, config) -> Tuple[Any, Dict]:
    """Train Logistic Regression."""
    logger.info("Training Logistic Regression...")
    
    params = config["models"]["logistic_regression"]["params"]
    
    model = LogisticRegression(**params)
    model.fit(X_train, y_train)
    
    # Evaluate
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]
    
    metrics = evaluate_model(y_test, y_pred, y_prob)
    
    logger.info(f"  Accuracy: {metrics['accuracy']:.4f}, ROC-AUC: {metrics['roc_auc']:.4f}")
    
    return model, metrics


def train_random_forest(X_train, y_train, X_test, y_test, config) -> Tuple[Any, Dict]:
    """Train Random Forest."""
    logger.info("Training Random Forest...")
    
    params = config["models"]["random_forest"]["params"]
    
    model = RandomForestClassifier(**params)
    model.fit(X_train, y_train)
    
    # Evaluate
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]
    
    metrics = evaluate_model(y_test, y_pred, y_prob)
    
    logger.info(f"  Accuracy: {metrics['accuracy']:.4f}, ROC-AUC: {metrics['roc_auc']:.4f}")
    
    return model, metrics


def train_xgboost(X_train, y_train, X_test, y_test, config, monotonic=False) -> Tuple[Any, Dict]:
    """Train XGBoost (with optional monotonic constraints)."""
    model_name = "Monotonic XGBoost" if monotonic else "XGBoost"
    logger.info(f"Training {model_name}...")
    
    if monotonic:
        params = config["models"]["monotonic_xgboost"]["params"].copy()
    else:
        params = config["models"]["xgboost"]["params"].copy()
    
    # Remove non-XGBoost params
    params.pop("tree_method", None)
    
    if monotonic:
        # Load feature groups to set monotonic constraints
        features_dir = PROJECT_ROOT / "features"
        with open(features_dir / "feature_groups.pkl", 'rb') as f:
            feature_groups = pickle.load(f)
        
        # Set monotonic constraints: 1 for attackable features (increasing), 0 for others
        monotone_constraints = [0] * X_train.shape[1]
        for idx in feature_groups["attackable"]:
            if idx < len(monotone_constraints):
                monotone_constraints[idx] = 1
        
        params["monotone_constraints"] = tuple(monotone_constraints)
        logger.info(f"  Set monotonic constraints on {sum(c == 1 for c in monotone_constraints)} features")
    
    model = xgb.XGBClassifier(**params, eval_metric='logloss')
    model.fit(
        X_train, y_train,
        eval_set=[(X_test, y_test)],
        verbose=False
    )
    
    # Evaluate
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]
    
    metrics = evaluate_model(y_test, y_pred, y_prob)
    
    logger.info(f"  Accuracy: {metrics['accuracy']:.4f}, ROC-AUC: {metrics['roc_auc']:.4f}")
    
    return model, metrics


class SimpleMLP(nn.Module):
    """Simple MLP for comparison."""
    
    def __init__(self, input_dim: int, hidden_dims: list, dropout: float = 0.3):
        super().__init__()
        
        layers = []
        prev_dim = input_dim
        
        for hidden_dim in hidden_dims:
            layers.append(nn.Linear(prev_dim, hidden_dim))
            layers.append(nn.ReLU())
            layers.append(nn.Dropout(dropout))
            prev_dim = hidden_dim
        
        layers.append(nn.Linear(prev_dim, 1))
        
        self.network = nn.Sequential(*layers)
    
    def forward(self, x):
        return self.network(x)


def train_mlp(X_train, y_train, X_val, y_val, X_test, y_test, config, adversarial=False) -> Tuple[Any, Dict]:
    """Train MLP (with optional adversarial training)."""
    model_name = "Adversarial MLP" if adversarial else "MLP"
    logger.info(f"Training {model_name}...")
    
    device = "cuda" if torch.cuda.is_available() else "cpu"
    logger.info(f"  Using device: {device}")
    
    if adversarial:
        params = config["models"]["adversarial_mlp"]["params"]
    else:
        params = config["models"]["mlp"]["params"]
    
    # Create model
    model = SimpleMLP(
        input_dim=X_train.shape[1],
        hidden_dims=params["hidden_dims"],
        dropout=params["dropout"]
    ).to(device)
    
    # Create data loaders
    train_dataset = TensorDataset(
        torch.FloatTensor(X_train),
        torch.FloatTensor(y_train)
    )
    val_dataset = TensorDataset(
        torch.FloatTensor(X_val),
        torch.FloatTensor(y_val)
    )
    
    train_loader = DataLoader(train_dataset, batch_size=params["batch_size"], shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=params["batch_size"], shuffle=False)
    
    # Optimizer and loss
    optimizer = torch.optim.Adam(model.parameters(), lr=params["learning_rate"])
    criterion = nn.BCEWithLogitsLoss()
    
    # Training loop
    best_val_loss = float('inf')
    patience_counter = 0
    
    for epoch in range(params["epochs"]):
        model.train()
        train_loss = 0.0
        
        for batch_x, batch_y in train_loader:
            batch_x = batch_x.to(device)
            batch_y = batch_y.to(device).unsqueeze(1)
            
            # Adversarial training
            if adversarial and epoch > 5:  # Start adversarial after 5 epochs
                # Simple FGSM attack
                batch_x.requires_grad = True
                logits = model(batch_x)
                loss = criterion(logits, batch_y)
                loss.backward()
                
                # Generate adversarial examples
                epsilon = 0.1
                adv_x = batch_x + epsilon * batch_x.grad.sign()
                adv_x = torch.clamp(adv_x, 0, 1).detach()
                
                # Mix clean and adversarial
                ratio = params.get("adversarial_ratio", 0.5)
                num_adv = int(len(batch_x) * ratio)
                
                if num_adv > 0:
                    batch_x = torch.cat([batch_x[num_adv:].detach(), adv_x[:num_adv]], dim=0)
            
            # Forward pass
            optimizer.zero_grad()
            logits = model(batch_x)
            loss = criterion(logits, batch_y)
            
            # Backward pass
            loss.backward()
            optimizer.step()
            
            train_loss += loss.item()
        
        # Validation
        model.eval()
        val_loss = 0.0
        
        with torch.no_grad():
            for batch_x, batch_y in val_loader:
                batch_x = batch_x.to(device)
                batch_y = batch_y.to(device).unsqueeze(1)
                
                logits = model(batch_x)
                loss = criterion(logits, batch_y)
                val_loss += loss.item()
        
        val_loss /= len(val_loader)
        
        # Early stopping
        if val_loss < best_val_loss:
            best_val_loss = val_loss
            patience_counter = 0
            best_model_state = model.state_dict()
        else:
            patience_counter += 1
            if patience_counter >= params["early_stopping_patience"]:
                logger.info(f"  Early stopping at epoch {epoch+1}")
                break
        
        if (epoch + 1) % 10 == 0:
            logger.info(f"  Epoch {epoch+1}/{params['epochs']}, Val Loss: {val_loss:.4f}")
    
    # Load best model
    model.load_state_dict(best_model_state)
    
    # Evaluate
    model.eval()
    with torch.no_grad():
        X_test_tensor = torch.FloatTensor(X_test).to(device)
        logits = model(X_test_tensor)
        y_prob = torch.sigmoid(logits).cpu().numpy().squeeze()
        y_pred = (y_prob > 0.5).astype(int)
    
    metrics = evaluate_model(y_test, y_pred, y_prob)
    
    logger.info(f"  Accuracy: {metrics['accuracy']:.4f}, ROC-AUC: {metrics['roc_auc']:.4f}")
    
    # Move model back to CPU for saving
    model = model.cpu()
    
    return model, metrics


def train_shieldnet(X_train, y_train, X_val, y_val, X_test, y_test, feature_groups, config) -> Tuple[Any, Dict]:
    """Train ShieldNet."""
    logger.info("Training ShieldNet...")
    
    device = "cuda" if torch.cuda.is_available() else "cpu"
    logger.info(f"  Using device: {device}")
    
    params = config["models"]["shieldnet"]["params"]
    
    # Create model
    model = ShieldNet(
        num_attackable_features=len(feature_groups["attackable"]),
        num_protected_features=len(feature_groups["protected"]),
        monotonic_hidden_dims=params["monotonic_hidden_dims"],
        free_hidden_dims=params["free_hidden_dims"],
        fusion_hidden_dims=params["fusion_hidden_dims"],
        epsilon=params["epsilon"],
        dropout=params["dropout"]
    )
    
    # Create trainer
    trainer = ShieldNetTrainer(
        model=model,
        device=device,
        learning_rate=params["learning_rate"],
        monotonic_penalty=0.01
    )
    
    # Create data loaders
    train_dataset = TensorDataset(
        torch.FloatTensor(X_train),
        torch.FloatTensor(y_train)
    )
    val_dataset = TensorDataset(
        torch.FloatTensor(X_val),
        torch.FloatTensor(y_val)
    )
    test_dataset = TensorDataset(
        torch.FloatTensor(X_test),
        torch.FloatTensor(y_test)
    )
    
    train_loader = DataLoader(train_dataset, batch_size=params["batch_size"], shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=params["batch_size"], shuffle=False)
    test_loader = DataLoader(test_dataset, batch_size=params["batch_size"], shuffle=False)
    
    # Training loop
    attackable_indices = np.array(feature_groups["attackable"])
    protected_indices = np.array(feature_groups["protected"])
    
    best_val_acc = 0.0
    patience_counter = 0
    
    for epoch in range(params["epochs"]):
        # Train
        train_metrics = trainer.train_epoch(
            train_loader,
            attackable_indices,
            protected_indices,
            adversarial_ratio=params.get("adversarial_ratio", 0.5),
            attack_epsilon=0.1
        )
        
        # Validate
        val_metrics = trainer.evaluate(val_loader, attackable_indices, protected_indices)
        
        # Early stopping
        if val_metrics["accuracy"] > best_val_acc:
            best_val_acc = val_metrics["accuracy"]
            patience_counter = 0
            best_model_state = model.state_dict()
        else:
            patience_counter += 1
            if patience_counter >= 10:
                logger.info(f"  Early stopping at epoch {epoch+1}")
                break
        
        if (epoch + 1) % 10 == 0:
            logger.info(f"  Epoch {epoch+1}/{params['epochs']}, "
                       f"Train Acc: {train_metrics['accuracy']:.4f}, "
                       f"Val Acc: {val_metrics['accuracy']:.4f}")
    
    # Load best model
    model.load_state_dict(best_model_state)
    trainer.model = model
    
    # Evaluate
    test_metrics = trainer.evaluate(test_loader, attackable_indices, protected_indices)
    
    logger.info(f"  Accuracy: {test_metrics['accuracy']:.4f}, ROC-AUC: {test_metrics['roc_auc']:.4f}")
    
    # Move model to CPU for saving
    model = model.cpu()
    
    return model, test_metrics


def save_models_and_results(models: Dict[str, Any], results: Dict[str, Dict]):
    """Save trained models and results."""
    logger.info("Saving models and results...")
    
    models_dir = PROJECT_ROOT / "models"
    models_dir.mkdir(exist_ok=True)
    
    # Save sklearn models
    for name in ["lr", "rf", "xgb", "mono_xgb"]:
        if name in models:
            with open(models_dir / f"{name}_model.pkl", 'wb') as f:
                pickle.dump(models[name], f)
    
    # Save PyTorch models
    for name in ["mlp", "adv_mlp", "shieldnet"]:
        if name in models:
            torch.save(models[name].state_dict(), models_dir / f"{name}_model.pth")
    
    # Save results
    results_dir = PROJECT_ROOT / "reports"
    results_dir.mkdir(exist_ok=True)
    
    # Convert to DataFrame for easy viewing
    results_df = pd.DataFrame(results).T
    results_df.to_csv(results_dir / "model_comparison_clean.csv")
    
    # Save as JSON
    with open(results_dir / "model_comparison_clean.json", 'w') as f:
        json.dump(results, f, indent=2)
    
    logger.info(f"Models saved to {models_dir}")
    logger.info(f"Results saved to {results_dir}")


def main():
    """Main training pipeline."""
    setup_logging()
    
    logger.info("=" * 80)
    logger.info("AdversarialShield: Model Training")
    logger.info("=" * 80)
    
    # Load config and data
    config = load_config()
    X_train, X_val, X_test, y_train, y_val, y_test, feature_groups = load_data()
    
    models = {}
    results = {}
    
    # 1. Logistic Regression
    if config["models"]["logistic_regression"]["enabled"]:
        models["lr"], results["lr"] = train_logistic_regression(
            X_train, y_train, X_test, y_test, config
        )
    
    # 2. Random Forest
    if config["models"]["random_forest"]["enabled"]:
        models["rf"], results["rf"] = train_random_forest(
            X_train, y_train, X_test, y_test, config
        )
    
    # 3. XGBoost
    if config["models"]["xgboost"]["enabled"]:
        models["xgb"], results["xgb"] = train_xgboost(
            X_train, y_train, X_test, y_test, config, monotonic=False
        )
    
    # 4. Monotonic XGBoost
    if config["models"]["monotonic_xgboost"]["enabled"]:
        models["mono_xgb"], results["mono_xgb"] = train_xgboost(
            X_train, y_train, X_test, y_test, config, monotonic=True
        )
    
    # 5. MLP
    if config["models"]["mlp"]["enabled"]:
        models["mlp"], results["mlp"] = train_mlp(
            X_train, y_train, X_val, y_val, X_test, y_test, config, adversarial=False
        )
    
    # 6. Adversarial MLP
    if config["models"]["adversarial_mlp"]["enabled"]:
        models["adv_mlp"], results["adv_mlp"] = train_mlp(
            X_train, y_train, X_val, y_val, X_test, y_test, config, adversarial=True
        )
    
    # 7. ShieldNet
    if config["models"]["shieldnet"]["enabled"]:
        models["shieldnet"], results["shieldnet"] = train_shieldnet(
            X_train, y_train, X_val, y_val, X_test, y_test, feature_groups, config
        )
    
    # Save everything
    save_models_and_results(models, results)
    
    # Print summary
    logger.info("=" * 80)
    logger.info("Training Complete! Summary:")
    logger.info("=" * 80)
    
    results_df = pd.DataFrame(results).T
    print("\n", results_df.to_string())
    
    logger.info("")
    logger.info("Next steps:")
    logger.info("  1. Run: python scripts/run_attacks.py")
    logger.info("  2. Run: python scripts/run_arena.py")
    logger.info("  3. Launch dashboard: streamlit run dashboard/app.py")


if __name__ == "__main__":
    main()
