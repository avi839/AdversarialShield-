"""
Setup Verification Script for AdversarialShield

Checks that all dependencies are installed and the project is ready to run.

Author: Shanmukha
"""

import sys
from pathlib import Path

def check_python_version():
    """Check Python version."""
    print("🔍 Checking Python version...")
    version = sys.version_info
    
    if version.major == 3 and version.minor >= 8:
        print(f"   ✅ Python {version.major}.{version.minor}.{version.micro} (OK)")
        return True
    else:
        print(f"   ❌ Python {version.major}.{version.minor}.{version.micro} (Need 3.8+)")
        return False

def check_dependencies():
    """Check required packages."""
    print("\n🔍 Checking dependencies...")
    
    required = {
        'numpy': 'numpy',
        'pandas': 'pandas',
        'sklearn': 'scikit-learn',
        'torch': 'PyTorch',
        'xgboost': 'XGBoost',
        'streamlit': 'Streamlit',
        'plotly': 'Plotly',
        'yaml': 'PyYAML',
        'loguru': 'Loguru'
    }
    
    all_ok = True
    
    for module, name in required.items():
        try:
            __import__(module)
            print(f"   ✅ {name}")
        except ImportError:
            print(f"   ❌ {name} (Not installed)")
            all_ok = False
    
    return all_ok

def check_directory_structure():
    """Check project directories exist."""
    print("\n🔍 Checking directory structure...")
    
    required_dirs = [
        'config', 'data', 'features', 'models', 'attacks', 
        'defenses', 'arena', 'gate', 'dashboard', 'reports', 
        'notebooks', 'scripts', 'tests'
    ]
    
    project_root = Path(__file__).parent
    all_ok = True
    
    for dirname in required_dirs:
        dirpath = project_root / dirname
        if dirpath.exists():
            print(f"   ✅ {dirname}/")
        else:
            print(f"   ❌ {dirname}/ (Missing)")
            all_ok = False
    
    return all_ok

def check_key_files():
    """Check key files exist."""
    print("\n🔍 Checking key files...")
    
    project_root = Path(__file__).parent
    
    key_files = {
        'README.md': 'Project README',
        'requirements.txt': 'Dependencies list',
        'config/config.yaml': 'Configuration',
        'models/shieldnet.py': 'ShieldNet implementation',
        'scripts/prepare_data.py': 'Data preparation script',
        'scripts/train_models.py': 'Training script',
        'dashboard/app.py': 'Dashboard app',
        'GETTING_STARTED.md': 'Getting started guide',
        'PRESENTATION_GUIDE.md': 'Presentation guide'
    }
    
    all_ok = True
    
    for filepath, description in key_files.items():
        full_path = project_root / filepath
        if full_path.exists():
            print(f"   ✅ {description}")
        else:
            print(f"   ❌ {description} (Missing)")
            all_ok = False
    
    return all_ok

def check_data_status():
    """Check if data has been prepared."""
    print("\n🔍 Checking data status...")
    
    project_root = Path(__file__).parent
    data_dir = project_root / 'data'
    
    data_files = ['X_train.npy', 'X_val.npy', 'X_test.npy', 
                  'y_train.npy', 'y_val.npy', 'y_test.npy']
    
    if all((data_dir / f).exists() for f in data_files):
        print("   ✅ Data prepared")
        return True
    else:
        print("   ⏳ Data not prepared yet")
        print("   ℹ️  Run: python scripts/prepare_data.py")
        return False

def check_models_status():
    """Check if models have been trained."""
    print("\n🔍 Checking models status...")
    
    project_root = Path(__file__).parent
    models_dir = project_root / 'models'
    
    model_files = ['lr_model.pkl', 'rf_model.pkl', 'xgb_model.pkl']
    
    if any((models_dir / f).exists() for f in model_files):
        print("   ✅ Models trained")
        return True
    else:
        print("   ⏳ Models not trained yet")
        print("   ℹ️  Run: python scripts/train_models.py")
        return False

def check_cuda():
    """Check CUDA availability."""
    print("\n🔍 Checking CUDA (GPU) availability...")
    
    try:
        import torch
        if torch.cuda.is_available():
            print(f"   ✅ CUDA available ({torch.cuda.get_device_name(0)})")
            return True
        else:
            print("   ℹ️  CUDA not available (will use CPU)")
            print("   ℹ️  Training will be slower but still works")
            return True
    except Exception as e:
        print(f"   ⚠️  Could not check CUDA: {e}")
        return True

def print_summary(checks):
    """Print summary of checks."""
    print("\n" + "=" * 60)
    print("📊 VERIFICATION SUMMARY")
    print("=" * 60)
    
    total = len(checks)
    passed = sum(checks.values())
    
    for name, status in checks.items():
        status_str = "✅ PASS" if status else "❌ FAIL"
        print(f"{status_str} - {name}")
    
    print("\n" + "=" * 60)
    print(f"Result: {passed}/{total} checks passed")
    print("=" * 60)
    
    if passed == total:
        print("\n🎉 All checks passed! You're ready to go!")
        print("\nNext steps:")
        print("  1. python scripts/prepare_data.py")
        print("  2. python scripts/train_models.py")
        print("  3. streamlit run dashboard/app.py")
    elif passed >= total - 2:
        print("\n⚠️  Almost ready! Fix the failing checks above.")
    else:
        print("\n❌ Setup incomplete. Please install missing dependencies:")
        print("   pip install -r requirements.txt")

def main():
    """Run all verification checks."""
    print("=" * 60)
    print("🛡️  AdversarialShield: Setup Verification")
    print("=" * 60)
    
    checks = {
        'Python Version': check_python_version(),
        'Dependencies': check_dependencies(),
        'Directory Structure': check_directory_structure(),
        'Key Files': check_key_files(),
        'Data Prepared': check_data_status(),
        'Models Trained': check_models_status(),
        'CUDA Check': check_cuda()
    }
    
    print_summary(checks)
    
    return all(checks.values())

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
