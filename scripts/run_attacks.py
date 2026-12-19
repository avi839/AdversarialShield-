"""
Run Attacks Against All Models

Executes all attack types against all trained models and generates:
1. Attack success rates per model
2. Transfer matrix (attack crafted on A, tested on B)
3. Robustness comparison across models
4. Attack visualizations

Author: Shanmukha
"""

import os
import sys
import numpy as np
import pandas as pd
from pathlib import Path
from typing import Dict, List, Tuple
import yaml
import pickle
import json
from loguru import logger
from tqdm import tqdm

# ML libraries
import torch
from torch.utils.data import DataLoader, TensorDataset

# Add project root to path
PROJECT_ROOT = Path(__file__).parent.parent
sys.path.append(str(PROJECT_ROOT))

# Import attacks
from attacks.fgsm import FGSMAttack
from attacks.pgd import PGDAttack
from attacks.constrained import ConstrainedAddOnlyAttack
from attacks.cw import CarliniWagnerAttack

# Import models
from models.shieldnet import ShieldNet


def setup_logging():
    """Setup logging."""
    log_dir = PROJECT_ROOT / "logs"
    log_dir.mkdir(exist_ok=True)
    
    logger.add(
        log_dir / "run_attacks.log",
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


def load_data_and_models():
    """Load test data and trained models."""
    logger.info("Loading test data...")
    
    data_dir = PROJECT_ROOT / "data"
    X_test = np.load(data_dir / "X_test.npy")
    y_test = np.load(data_dir / "y_test.npy")
    
    features_dir = PROJECT_ROOT / "features"
    with open(features_dir / "feature_groups.pkl", 'rb') as f:
        feature_groups = pickle.load(f)
    
    logger.info(f"Test data loaded: {X_test.shape}")
    
    # Load models
    logger.info("Loading trained models...")
    models_dir = PROJECT_ROOT / "models"
    models = {}
    
    # Sklearn models
    for name in ["lr", "rf", "xgb", "mono_xgb"]:
        model_path = models_dir / f"{name}_model.pkl"
        if model_path.exists():
            with open(model_path, 'rb') as f:
                models[name] = pickle.load(f)
            logger.info(f"  Loaded {name}")
    
    # PyTorch models need special handling
    # We'll create wrapper classes for consistent interface
    
    logger.info(f"Loaded {len(models)} models")
    
    return X_test, y_test, feature_groups, models


def run_fgsm_attacks(
    models: Dict,
    X_test: np.ndarray,
    y_test: np.ndarray,
    feature_groups: Dict,
    config: Dict
) -> Dict:
    """
    Run FGSM attacks against all models.
    
    Returns:
        Dictionary with results per model per epsilon
    """
    logger.info("=" * 80)
    logger.info("Running FGSM Attacks")
    logger.info("=" * 80)
    
    epsilons = config["attacks"]["fgsm"]["epsilons"]
    attackable_indices = np.array(feature_groups["attackable"])
    
    results = {}
    
    for model_name, model in models.items():
        logger.info(f"\nAttacking {model_name}...")
        results[model_name] = {}
        
        for epsilon in tqdm(epsilons, desc=f"FGSM {model_name}"):
            # Create PyTorch wrapper if sklearn model
            if hasattr(model, 'predict_proba'):
                # Sklearn model - skip for now or create wrapper
                logger.warning(f"  Skipping sklearn model {model_name} for gradient attacks")
                continue
            
            # For PyTorch models
            attack = FGSMAttack(model, epsilon=epsilon)
            
            # Sample subset for speed
            sample_size = min(1000, len(X_test))
            indices = np.random.choice(len(X_test), sample_size, replace=False)
            
            X_sample = torch.FloatTensor(X_test[indices])
            y_sample = torch.FloatTensor(y_test[indices])
            
            # Run constrained attack
            X_adv = attack.generate_constrained(
                X_sample,
                y_sample,
                attackable_indices,
                add_only=True
            )
            
            # Evaluate
            metrics = attack.evaluate(X_sample, y_sample)
            
            results[model_name][f"epsilon_{epsilon}"] = metrics
            
            logger.info(f"  ε={epsilon}: Clean={metrics['clean_accuracy']:.3f}, "
                       f"Adv={metrics['adversarial_accuracy']:.3f}, "
                       f"ASR={metrics['attack_success_rate']:.3f}")
    
    return results


def run_pgd_attacks(
    models: Dict,
    X_test: np.ndarray,
    y_test: np.ndarray,
    feature_groups: Dict,
    config: Dict
) -> Dict:
    """Run PGD attacks against all models."""
    logger.info("=" * 80)
    logger.info("Running PGD Attacks")
    logger.info("=" * 80)
    
    epsilons = config["attacks"]["pgd"]["epsilons"]
    attackable_indices = np.array(feature_groups["attackable"])
    
    results = {}
    
    for model_name, model in models.items():
        logger.info(f"\nAttacking {model_name}...")
        results[model_name] = {}
        
        for epsilon in tqdm(epsilons, desc=f"PGD {model_name}"):
            if hasattr(model, 'predict_proba'):
                logger.warning(f"  Skipping sklearn model {model_name}")
                continue
            
            attack = PGDAttack(
                model,
                epsilon=epsilon,
                alpha=config["attacks"]["pgd"]["alpha"],
                num_steps=config["attacks"]["pgd"]["num_steps"]
            )
            
            sample_size = min(500, len(X_test))  # PGD is slower
            indices = np.random.choice(len(X_test), sample_size, replace=False)
            
            X_sample = torch.FloatTensor(X_test[indices])
            y_sample = torch.FloatTensor(y_test[indices])
            
            X_adv = attack.generate_constrained(
                X_sample,
                y_sample,
                attackable_indices,
                add_only=True
            )
            
            metrics = attack.evaluate(X_sample, y_sample)
            
            results[model_name][f"epsilon_{epsilon}"] = metrics
            
            logger.info(f"  ε={epsilon}: Clean={metrics['clean_accuracy']:.3f}, "
                       f"Adv={metrics['adversarial_accuracy']:.3f}, "
                       f"ASR={metrics['attack_success_rate']:.3f}")
    
    return results


def run_constrained_attacks(
    models: Dict,
    X_test: np.ndarray,
    y_test: np.ndarray,
    feature_groups: Dict,
    config: Dict
) -> Dict:
    """Run constrained add-only attacks."""
    logger.info("=" * 80)
    logger.info("Running Constrained Add-Only Attacks")
    logger.info("=" * 80)
    
    budgets = config["attacks"]["constrained_add_only"]["budgets"]
    attackable_indices = np.array(feature_groups["attackable"])
    
    results = {}
    
    for model_name, model in models.items():
        logger.info(f"\nAttacking {model_name}...")
        results[model_name] = {}
        
        for budget in tqdm(budgets, desc=f"Constrained {model_name}"):
            if hasattr(model, 'predict_proba'):
                logger.warning(f"  Skipping sklearn model {model_name}")
                continue
            
            attack = ConstrainedAddOnlyAttack(
                model,
                budget=budget,
                max_increase=config["attacks"]["constrained_add_only"]["max_increase"],
                num_steps=50
            )
            
            sample_size = min(500, len(X_test))
            indices = np.random.choice(len(X_test), sample_size, replace=False)
            
            X_sample = torch.FloatTensor(X_test[indices])
            y_sample = torch.FloatTensor(y_test[indices])
            
            X_adv = attack.generate(X_sample, y_sample, attackable_indices)
            
            metrics = attack.evaluate(X_sample, y_sample, attackable_indices)
            
            results[model_name][f"budget_{budget}"] = metrics
            
            logger.info(f"  Budget={budget}: Clean={metrics['clean_accuracy']:.3f}, "
                       f"Adv={metrics['adversarial_accuracy']:.3f}, "
                       f"ASR={metrics['attack_success_rate']:.3f}")
    
    return results


def generate_transfer_matrix(
    models: Dict,
    X_test: np.ndarray,
    y_test: np.ndarray,
    feature_groups: Dict
) -> pd.DataFrame:
    """
    Generate attack transfer matrix.
    
    Craft attack on model A, test on all models.
    
    Returns:
        DataFrame with transfer results
    """
    logger.info("=" * 80)
    logger.info("Generating Transfer Matrix")
    logger.info("=" * 80)
    
    model_names = list(models.keys())
    transfer_matrix = np.zeros((len(model_names), len(model_names)))
    
    attackable_indices = np.array(feature_groups["attackable"])
    sample_size = min(500, len(X_test))
    indices = np.random.choice(len(X_test), sample_size, replace=False)
    
    X_sample = torch.FloatTensor(X_test[indices])
    y_sample = torch.FloatTensor(y_test[indices])
    
    for i, source_model_name in enumerate(model_names):
        logger.info(f"\nCrafting attacks on {source_model_name}...")
        
        source_model = models[source_model_name]
        
        if hasattr(source_model, 'predict_proba'):
            logger.warning(f"  Skipping sklearn model")
            continue
        
        # Craft FGSM attack on source model
        attack = FGSMAttack(source_model, epsilon=0.1)
        X_adv = attack.generate_constrained(
            X_sample,
            y_sample,
            attackable_indices,
            add_only=True
        )
        
        # Test on all models
        for j, target_model_name in enumerate(model_names):
            target_model = models[target_model_name]
            
            if hasattr(target_model, 'predict_proba'):
                continue
            
            target_model.eval()
            with torch.no_grad():
                logits = target_model(X_adv)
                preds = (torch.sigmoid(logits).squeeze() > 0.5).float()
                
                # Attack success rate
                asr = (preds != y_sample).float().mean().item()
                transfer_matrix[i, j] = asr
            
            logger.info(f"  {source_model_name} → {target_model_name}: ASR={asr:.3f}")
    
    # Create DataFrame
    transfer_df = pd.DataFrame(
        transfer_matrix,
        index=model_names,
        columns=model_names
    )
    
    return transfer_df


def save_results(
    fgsm_results: Dict,
    pgd_results: Dict,
    constrained_results: Dict,
    transfer_matrix: pd.DataFrame
):
    """Save all attack results."""
    logger.info("Saving attack results...")
    
    reports_dir = PROJECT_ROOT / "reports"
    reports_dir.mkdir(exist_ok=True)
    
    # Save individual attack results
    with open(reports_dir / "fgsm_results.json", 'w') as f:
        json.dump(fgsm_results, f, indent=2)
    
    with open(reports_dir / "pgd_results.json", 'w') as f:
        json.dump(pgd_results, f, indent=2)
    
    with open(reports_dir / "constrained_results.json", 'w') as f:
        json.dump(constrained_results, f, indent=2)
    
    # Save transfer matrix
    transfer_matrix.to_csv(reports_dir / "transfer_matrix.csv")
    
    logger.info(f"Results saved to {reports_dir}")


def main():
    """Main attack execution pipeline."""
    setup_logging()
    
    logger.info("=" * 80)
    logger.info("AdversarialShield: Attack Execution")
    logger.info("=" * 80)
    
    # Load configuration
    config = load_config()
    
    # Load data and models
    X_test, y_test, feature_groups, models = load_data_and_models()
    
    if len(models) == 0:
        logger.error("No models loaded! Train models first.")
        logger.info("Run: python scripts/train_models.py")
        return
    
    # Run attacks
    fgsm_results = run_fgsm_attacks(models, X_test, y_test, feature_groups, config)
    pgd_results = run_pgd_attacks(models, X_test, y_test, feature_groups, config)
    constrained_results = run_constrained_attacks(models, X_test, y_test, feature_groups, config)
    
    # Generate transfer matrix
    transfer_matrix = generate_transfer_matrix(models, X_test, y_test, feature_groups)
    
    # Save results
    save_results(fgsm_results, pgd_results, constrained_results, transfer_matrix)
    
    logger.info("=" * 80)
    logger.info("Attack execution complete!")
    logger.info("=" * 80)
    logger.info("")
    logger.info("Next steps:")
    logger.info("  1. View results in reports/ folder")
    logger.info("  2. Run: python scripts/run_arena.py")
    logger.info("  3. Launch dashboard: streamlit run dashboard/app.py")


if __name__ == "__main__":
    main()
