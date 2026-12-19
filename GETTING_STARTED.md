# Getting Started with AdversarialShield

This guide will help you set up and run the AdversarialShield project from scratch.

## 📋 Prerequisites

- **Python 3.8+** (3.9 or 3.10 recommended)
- **pip** package manager
- **Git** (for version control)
- **CUDA** (optional, for GPU acceleration)
- At least **8GB RAM** (16GB recommended)
- At least **10GB free disk space**

## 🚀 Quick Start (5 Steps)

### Step 1: Set Up Virtual Environment

```powershell
# Create virtual environment
python -m venv venv

# Activate it
.\venv\Scripts\Activate

# Verify activation (you should see (venv) in your prompt)
python --version
```

### Step 2: Install Dependencies

```powershell
# Upgrade pip first
python -m pip install --upgrade pip

# Install all required packages
pip install -r requirements.txt

# Verify installation
python -c "import torch; import sklearn; import xgboost; print('All packages installed successfully!')"
```

### Step 3: Prepare Data

```powershell
# Run data preparation script
python scripts/prepare_data.py

# This will:
# - Create synthetic EMBER-like dataset (100k samples)
# - Split into train/val/test sets (70/15/15)
# - Identify attackable vs protected features
# - Save processed data to data/ folder
```

**Expected output:**
- `data/X_train.npy`, `data/X_val.npy`, `data/X_test.npy`
- `data/y_train.npy`, `data/y_val.npy`, `data/y_test.npy`
- `features/feature_groups.pkl`
- `data/metadata.yaml`

### Step 4: Train All Models

```powershell
# Train all 7 models (this takes 15-30 minutes depending on hardware)
python scripts/train_models.py

# Models trained:
# 1. Logistic Regression (fast)
# 2. Random Forest (medium)
# 3. XGBoost (medium)
# 4. Monotonic XGBoost (medium)
# 5. MLP (slow, ~5 min)
# 6. Adversarial MLP (slow, ~10 min)
# 7. ShieldNet (slow, ~10 min)
```

**Expected output:**
- Trained models saved in `models/` folder
- Performance comparison in `reports/model_comparison_clean.csv`
- Training logs in `logs/train_models.log`

### Step 5: Launch Dashboard

```powershell
# Start Streamlit dashboard
streamlit run dashboard/app.py

# Dashboard will open at http://localhost:8501
```

## 📊 What You'll See

After running the above steps, you'll have:

1. **7 Trained Models** with clean accuracy metrics
2. **Feature Groups** identified (attackable vs protected)
3. **Interactive Dashboard** showing model comparisons

## 🎯 Next Steps

### Run Attacks (Optional but Recommended)

```powershell
# Run all attacks against all models
python scripts/run_attacks.py

# This generates:
# - Adversarial examples using FGSM, PGD, Constrained, MalGAN
# - Attack success rates per model
# - Transfer matrix (attack transferability)
```

### Run Arena Simulation (Advanced)

```powershell
# Simulate multi-round Red vs Blue team battle
python scripts/run_arena.py

# This shows:
# - How models degrade under adaptive attacks
# - Which defenses are most robust
# - Arena survival metrics
```

### Explore in Jupyter Notebooks

```powershell
# Start Jupyter
jupyter notebook

# Open notebooks/ folder for:
# - E1_Clean_Comparison.ipynb
# - E2_Attack_Analysis.ipynb
# - E3_ShieldNet_Analysis.ipynb
# - E4_Arena_Visualization.ipynb
```

## 🐛 Troubleshooting

### Issue: `pip install` fails

**Solution:**
```powershell
# Try installing packages one by one
pip install numpy pandas scikit-learn
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install xgboost adversarial-robustness-toolbox
pip install streamlit shap matplotlib seaborn
```

### Issue: CUDA not available

**Solution:**
- The project works fine on CPU (just slower)
- To enable GPU, install PyTorch with CUDA:
  ```powershell
  pip install torch torchvision --index-url https://download.pytorch.org/whl/cu118
  ```

### Issue: Out of memory during training

**Solution:**
- Reduce batch size in `config/config.yaml`
- Reduce `subset_size` in dataset configuration
- Close other applications

### Issue: `ember` package not found

**Solution:**
- This is expected! The project uses synthetic data by default
- Real EMBER dataset requires: `pip install ember`
- But synthetic data works perfectly for demonstration

## 📁 Project Structure Overview

```
adversarialshield/
├── config/
│   └── config.yaml          # All configuration settings
├── data/                     # Processed datasets
├── features/                 # Feature groups (threat model)
├── models/                   # Trained model files
│   └── shieldnet.py         # ShieldNet implementation
├── attacks/                  # Attack implementations
├── defenses/                 # Defense implementations
├── arena/                    # Arena simulation code
├── gate/                     # Robustness gate logic
├── dashboard/                # Streamlit dashboard
│   └── app.py               # Main dashboard file
├── reports/                  # Results and figures
├── notebooks/                # Jupyter notebooks
├── scripts/
│   ├── prepare_data.py      # Data preparation
│   ├── train_models.py      # Model training
│   ├── run_attacks.py       # Attack execution
│   └── run_arena.py         # Arena simulation
├── tests/                    # Unit tests
├── requirements.txt          # Python dependencies
└── README.md                 # Project overview
```

## 🎓 For Your Presentation

### Key Files to Demonstrate:

1. **models/shieldnet.py** - Your novel contribution
2. **config/config.yaml** - Show threat model feature split
3. **reports/model_comparison_clean.csv** - Clean accuracy comparison
4. **dashboard/app.py** - Interactive demo

### Key Points to Explain:

1. **Problem**: High accuracy ≠ security
2. **Threat Model**: Add-only attacks on attackable features
3. **Solution**: ShieldNet with relaxed monotonic constraints
4. **Validation**: Arena + Robustness Gate

### Demo Flow:

1. Show dashboard with clean model comparison
2. Run an attack live (if time permits)
3. Show ShieldNet epsilon trade-off dial
4. Show Arena results (robustness over rounds)
5. Show Robustness Gate (PASS/FAIL verdict)

## 💡 Tips for Success

1. **Run everything at least once** before your presentation
2. **Save screenshots** of key results
3. **Prepare to explain** the threat model (attackable vs protected features)
4. **Have backup** - export results to PDF in case live demo fails
5. **Practice** the epsilon dial explanation (robustness vs accuracy trade-off)

## 🆘 Need Help?

### Check logs:
```powershell
Get-Content logs/train_models.log -Tail 50
```

### Verify installation:
```powershell
python -c "import sys; print(sys.executable)"
python -c "import torch; print(f'PyTorch: {torch.__version__}')"
python -c "import sklearn; print(f'scikit-learn: {sklearn.__version__}')"
```

### Test ShieldNet:
```powershell
python models/shieldnet.py
```

## ✅ Checklist Before Presentation

- [ ] Virtual environment activated
- [ ] All dependencies installed
- [ ] Data prepared (check `data/` folder)
- [ ] All models trained (check `models/` folder)
- [ ] Dashboard can launch successfully
- [ ] Screenshots/backup slides ready
- [ ] Understand ShieldNet architecture
- [ ] Can explain threat model
- [ ] Can explain epsilon parameter
- [ ] Results saved in `reports/` folder

## 🎉 You're Ready!

Once you complete the 5 quick start steps, you have a fully functional master-class level project that:

✅ Implements all assignment requirements  
✅ Adds a novel contribution (ShieldNet)  
✅ Includes industry-level validation (Arena + Gate)  
✅ Has an interactive dashboard  
✅ Generates publication-quality results  

**High accuracy is not security. Security is accuracy that survives an attacker.**

Good luck with your presentation! 🚀
