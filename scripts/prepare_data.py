"""
Data Preparation Script for AdversarialShield

Downloads and prepares the EMBER dataset:
1. Downloads EMBER 2018 v2 dataset
2. Extracts features
3. Creates train/val/test splits
4. Identifies attackable vs protected features (threat model)
5. Saves processed data

Author: Shanmukha
"""

import os
import sys
import numpy as np
import pandas as pd
from pathlib import Path
from typing import Tuple, Dict, List
import yaml
from loguru import logger
from tqdm import tqdm
import pickle

# Add project root to path
PROJECT_ROOT = Path(__file__).parent.parent
sys.path.append(str(PROJECT_ROOT))


def setup_logging():
    """Setup logging configuration."""
    log_dir = PROJECT_ROOT / "logs"
    log_dir.mkdir(exist_ok=True)
    
    logger.add(
        log_dir / "data_preparation.log",
        rotation="10 MB",
        level="INFO",
        format="{time:YYYY-MM-DD HH:mm:ss} | {level: <8} | {message}"
    )


def load_config() -> Dict:
    """Load configuration from config.yaml."""
    config_path = PROJECT_ROOT / "config" / "config.yaml"
    with open(config_path, 'r') as f:
        config = yaml.safe_load(f)
    return config


def download_ember_dataset(data_dir: Path, force_download: bool = False) -> bool:
    """
    Download and prepare real EMBER dataset.
    
    EMBER (Endgame Malware BEnchmark for Research) is a labeled dataset
    of 1.1 million PE files (900K train, 200K test).
    
    Reference: Anderson & Roth, "EMBER: An Open Dataset for Training Static 
    PE Malware Machine Learning Models," arXiv 1804.04637, 2018
    
    Website: https://github.com/elastic/ember
    
    Args:
        data_dir: Directory to store EMBER data
        force_download: Force re-download even if exists
    
    Returns:
        True if real EMBER is available, False otherwise
    """
    logger.info("Checking EMBER dataset availability...")
    
    # Check if EMBER package is installed
    try:
        import ember
        logger.info("✅ EMBER package found.")
    except ImportError:
        logger.warning("❌ EMBER package not installed.")
        logger.info("To install EMBER:")
        logger.info("  pip install git+https://github.com/elastic/ember.git")
        logger.info("Falling back to synthetic data...")
        return False
    
    data_dir.mkdir(parents=True, exist_ok=True)
    ember_path = data_dir / "ember2018"
    
    # Check if already downloaded
    if ember_path.exists() and not force_download:
        # Verify files exist
        required_files = [
            "X_train.dat",
            "y_train.dat",
            "X_test.dat",
            "y_test.dat"
        ]
        
        all_exist = all((ember_path / f).exists() for f in required_files)
        
        if all_exist:
            logger.info("✅ EMBER dataset already downloaded.")
            return True
        else:
            logger.warning("⚠️ EMBER files incomplete, re-downloading...")
    
    # Download EMBER dataset
    logger.info("=" * 60)
    logger.info("📥 Downloading EMBER 2018 dataset...")
    logger.info("=" * 60)
    logger.warning("⏰ This will take 30-60 minutes and requires ~5GB space!")
    logger.info("")
    logger.info("What's being downloaded:")
    logger.info("  - 900,000 training samples (vectorized features)")
    logger.info("  - 200,000 test samples (vectorized features)")
    logger.info("  - 2381 features per sample")
    logger.info("  - Labels: malware (1), benign (0), unlabeled (-1)")
    logger.info("")
    
    try:
        # Create vectorized features (downloads and processes raw EMBER)
        ember.create_vectorized_features(str(ember_path))
        logger.info("✅ EMBER dataset downloaded successfully!")
        return True
        
    except Exception as e:
        logger.error(f"❌ Failed to download EMBER: {e}")
        logger.info("Falling back to synthetic data...")
        return False


def load_real_ember_data(data_dir: Path, subset_size: int) -> Tuple[np.ndarray, np.ndarray]:
    """
    Load real EMBER dataset.
    
    Args:
        data_dir: Directory containing EMBER data
        subset_size: Maximum number of samples to load
    
    Returns:
        X: Feature matrix
        y: Labels
    """
    logger.info(f"Loading real EMBER dataset...")
    
    import ember
    
    ember_path = data_dir / "ember2018"
    
    # Read vectorized features
    logger.info("  Reading training data...")
    X_train, y_train = ember.read_vectorized_features(str(ember_path), subset="train")
    
    logger.info("  Reading test data...")
    X_test, y_test = ember.read_vectorized_features(str(ember_path), subset="test")
    
    # Combine train and test
    X = np.vstack([X_train, X_test])
    y = np.hstack([y_train, y_test])
    
    # Remove unlabeled samples (y == -1)
    labeled_mask = (y != -1)
    X = X[labeled_mask]
    y = y[labeled_mask]
    
    logger.info(f"  Total labeled samples: {len(y):,}")
    logger.info(f"  Malware: {(y == 1).sum():,}")
    logger.info(f"  Benign: {(y == 0).sum():,}")
    logger.info(f"  Features: {X.shape[1]}")
    
    # Subsample if requested
    if subset_size < len(y):
        logger.info(f"  Subsampling to {subset_size:,} samples...")
        
        # Stratified sampling
        from sklearn.model_selection import train_test_split
        X, _, y, _ = train_test_split(
            X, y, 
            train_size=subset_size,
            stratify=y,
            random_state=42
        )
        
        logger.info(f"  Subset created: {X.shape}")
    
    # Handle NaN/Inf values
    X = np.nan_to_num(X, nan=0.0, posinf=1.0, neginf=0.0)
    
    # Normalize to [0, 1]
    logger.info("  Normalizing features...")
    X_min = X.min(axis=0)
    X_max = X.max(axis=0)
    X_range = X_max - X_min
    X_range[X_range == 0] = 1.0  # Avoid division by zero
    X = (X - X_min) / X_range
    
    logger.info(f"✅ Real EMBER data loaded: {X.shape}")
    
    return X, y


def create_synthetic_ember_data(
    num_samples: int,
    num_features: int = 2381,
    malware_ratio: float = 0.5,
    seed: int = 42
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Create synthetic data resembling EMBER features.
    
    Args:
        num_samples: Number of samples to generate
        num_features: Number of features (EMBER has 2381)
        malware_ratio: Ratio of malware samples
        seed: Random seed
        
    Returns:
        X: Feature matrix [num_samples, num_features]
        y: Labels [num_samples]
    """
    logger.info(f"Creating synthetic EMBER-like data with {num_samples} samples...")
    
    np.random.seed(seed)
    
    # Generate features with different distributions for malware vs benign
    num_malware = int(num_samples * malware_ratio)
    num_benign = num_samples - num_malware
    
    # Malware samples: higher values in certain feature groups
    X_malware = np.random.rand(num_malware, num_features)
    # Boost certain features for malware (simulating suspicious patterns)
    X_malware[:, :500] *= 2.0  # Byte histogram features
    X_malware[:, 500:1000] *= 1.5  # Import features
    
    # Benign samples: more balanced distribution
    X_benign = np.random.rand(num_benign, num_features) * 0.7
    
    # Combine
    X = np.vstack([X_malware, X_benign])
    y = np.hstack([np.ones(num_malware), np.zeros(num_benign)])
    
    # Shuffle
    shuffle_idx = np.random.permutation(num_samples)
    X = X[shuffle_idx]
    y = y[shuffle_idx]
    
    # Add some noise
    X += np.random.randn(*X.shape) * 0.05
    X = np.clip(X, 0, None)  # Ensure non-negative
    
    # Normalize to [0, 1]
    X = (X - X.min(axis=0)) / (X.max(axis=0) - X.min(axis=0) + 1e-8)
    
    logger.info(f"Synthetic data created: {X.shape}, Malware: {y.sum():.0f}, Benign: {(1-y).sum():.0f}")
    
    return X, y


def identify_feature_groups(num_features: int = 2381) -> Dict[str, List[int]]:
    """
    Identify attackable vs protected feature groups based on EMBER structure.
    
    EMBER feature groups (total 2381 features):
    - ByteHistogram: 0-255 (256 features)
    - ByteEntropyHistogram: 256-511 (256 features)
    - StringExtractor: 512-1023 (various string-related features)
    - GeneralFileInfo: 1024-1033 (10 features)
    - HeaderFileInfo: 1034-1095 (62 features)
    - SectionInfo: 1096-1600 (section-related)
    - ImportsInfo: 1601-2100 (import-related)
    - ExportsInfo: 2101-2380 (export-related)
    
    Attackable features (M): Features an attacker can easily increase
    - Byte histogram (can add padding)
    - Entropy histogram (can add data)
    - String features (can add benign strings)
    - Section counts (can add sections)
    - Import counts (can add imports)
    
    Protected features (F): Tied to malware behavior, hard to change
    - Header info (changing breaks binary)
    - Export info (tied to functionality)
    - Specific malicious API imports
    """
    logger.info("Identifying attackable vs protected feature groups...")
    
    attackable_indices = []
    protected_indices = []
    
    # Attackable: Byte histogram (0-255)
    attackable_indices.extend(range(0, 256))
    
    # Attackable: Byte entropy histogram (256-511)
    attackable_indices.extend(range(256, 512))
    
    # Mixed: String features (512-1023) - mostly attackable
    attackable_indices.extend(range(512, 900))
    protected_indices.extend(range(900, 1024))
    
    # Protected: General file info (1024-1033)
    protected_indices.extend(range(1024, 1034))
    
    # Protected: Header info (1034-1095)
    protected_indices.extend(range(1034, 1096))
    
    # Attackable: Section info (1096-1600) - can add sections
    attackable_indices.extend(range(1096, 1600))
    
    # Mixed: Imports (1601-2100)
    # Some imports are benign (attackable), some are suspicious (protected)
    attackable_indices.extend(range(1601, 1850))
    protected_indices.extend(range(1850, 2101))
    
    # Protected: Exports (2101-2380)
    protected_indices.extend(range(2101, min(2381, num_features)))
    
    # Ensure all features are covered
    all_indices = set(attackable_indices + protected_indices)
    missing_indices = set(range(num_features)) - all_indices
    
    if missing_indices:
        logger.warning(f"Missing {len(missing_indices)} features, adding to protected group")
        protected_indices.extend(list(missing_indices))
    
    logger.info(f"Attackable features: {len(attackable_indices)}")
    logger.info(f"Protected features: {len(protected_indices)}")
    
    return {
        "attackable": sorted(attackable_indices),
        "protected": sorted(protected_indices)
    }


def create_splits(
    X: np.ndarray,
    y: np.ndarray,
    train_ratio: float = 0.7,
    val_ratio: float = 0.15,
    test_ratio: float = 0.15,
    seed: int = 42
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Create train/val/test splits with stratification.
    """
    from sklearn.model_selection import train_test_split
    
    logger.info(f"Creating splits: train={train_ratio}, val={val_ratio}, test={test_ratio}")
    
    # First split: train + val vs test
    X_temp, X_test, y_temp, y_test = train_test_split(
        X, y,
        test_size=test_ratio,
        random_state=seed,
        stratify=y
    )
    
    # Second split: train vs val
    val_ratio_adjusted = val_ratio / (train_ratio + val_ratio)
    X_train, X_val, y_train, y_val = train_test_split(
        X_temp, y_temp,
        test_size=val_ratio_adjusted,
        random_state=seed,
        stratify=y_temp
    )
    
    logger.info(f"Train: {X_train.shape}, Val: {X_val.shape}, Test: {X_test.shape}")
    logger.info(f"Train malware ratio: {y_train.mean():.3f}")
    logger.info(f"Val malware ratio: {y_val.mean():.3f}")
    logger.info(f"Test malware ratio: {y_test.mean():.3f}")
    
    return X_train, X_val, X_test, y_train, y_val, y_test


def save_processed_data(
    data_dir: Path,
    X_train: np.ndarray,
    X_val: np.ndarray,
    X_test: np.ndarray,
    y_train: np.ndarray,
    y_val: np.ndarray,
    y_test: np.ndarray,
    feature_groups: Dict[str, List[int]]
):
    """Save processed data to disk."""
    logger.info("Saving processed data...")
    
    data_dir.mkdir(parents=True, exist_ok=True)
    
    # Save splits
    np.save(data_dir / "X_train.npy", X_train)
    np.save(data_dir / "X_val.npy", X_val)
    np.save(data_dir / "X_test.npy", X_test)
    np.save(data_dir / "y_train.npy", y_train)
    np.save(data_dir / "y_val.npy", y_val)
    np.save(data_dir / "y_test.npy", y_test)
    
    # Save feature groups
    features_dir = PROJECT_ROOT / "features"
    features_dir.mkdir(exist_ok=True)
    
    with open(features_dir / "feature_groups.pkl", 'wb') as f:
        pickle.dump(feature_groups, f)
    
    # Save metadata
    metadata = {
        "num_features": X_train.shape[1],
        "num_train": len(y_train),
        "num_val": len(y_val),
        "num_test": len(y_test),
        "train_malware_ratio": float(y_train.mean()),
        "val_malware_ratio": float(y_val.mean()),
        "test_malware_ratio": float(y_test.mean()),
        "num_attackable_features": len(feature_groups["attackable"]),
        "num_protected_features": len(feature_groups["protected"])
    }
    
    with open(data_dir / "metadata.yaml", 'w') as f:
        yaml.dump(metadata, f, default_flow_style=False)
    
    logger.info(f"Data saved to {data_dir}")
    logger.info(f"Feature groups saved to {features_dir}")


def main():
    """Main data preparation pipeline."""
    setup_logging()
    
    logger.info("=" * 80)
    logger.info("AdversarialShield: Data Preparation")
    logger.info("=" * 80)
    
    # Load configuration
    config = load_config()
    dataset_config = config["dataset"]
    
    data_dir = PROJECT_ROOT / dataset_config["data_dir"]
    subset_size = dataset_config["subset_size"]
    
    # Try to download/use real EMBER data
    has_real_data = download_ember_dataset(data_dir, force_download=False)
    
    if has_real_data:
        logger.info("=" * 60)
        logger.info("📊 Using REAL EMBER dataset")
        logger.info("=" * 60)
        try:
            X, y = load_real_ember_data(data_dir, subset_size)
        except Exception as e:
            logger.error(f"Failed to load real EMBER: {e}")
            logger.info("Falling back to synthetic data...")
            has_real_data = False
    
    if not has_real_data:
        logger.info("=" * 60)
        logger.info("🔬 Using SYNTHETIC EMBER-like dataset")
        logger.info("=" * 60)
        # Create synthetic data
        X, y = create_synthetic_ember_data(
            num_samples=subset_size,
            num_features=2381,
            malware_ratio=0.5,
            seed=dataset_config["random_seed"]
        )
    
    # Identify feature groups (threat model)
    feature_groups = identify_feature_groups(num_features=X.shape[1])
    
    # Create splits
    X_train, X_val, X_test, y_train, y_val, y_test = create_splits(
        X, y,
        train_ratio=dataset_config["train_ratio"],
        val_ratio=dataset_config["val_ratio"],
        test_ratio=dataset_config["test_ratio"],
        seed=dataset_config["random_seed"]
    )
    
    # Save processed data
    save_processed_data(
        data_dir,
        X_train, X_val, X_test,
        y_train, y_val, y_test,
        feature_groups
    )
    
    logger.info("=" * 80)
    logger.info("Data preparation complete!")
    logger.info("=" * 80)
    logger.info("")
    logger.info("Next steps:")
    logger.info("  1. Run: python scripts/train_models.py")
    logger.info("  2. Run: python scripts/run_attacks.py")
    logger.info("  3. Launch dashboard: streamlit run dashboard/app.py")


if __name__ == "__main__":
    main()
