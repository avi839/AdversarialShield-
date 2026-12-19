# Jupyter Notebooks for AdversarialShield

This folder contains Jupyter notebooks for interactive analysis and experimentation.

## 📓 Planned Notebooks

### E1_Clean_Comparison.ipynb
- Load all trained models
- Compare performance on clean test data
- Generate bar charts, radar plots
- Statistical significance testing

### E2_Attack_Analysis.ipynb
- Run attacks against all models
- Visualize attack success rates
- Compare robustness across model families
- Generate attack drop charts

### E3_Transfer_Matrix.ipynb
- Craft attacks on each model
- Test on all other models
- Generate transfer heatmap
- Analyze cross-model vulnerabilities

### E4_ShieldNet_Analysis.ipynb
- Deep dive into ShieldNet architecture
- Epsilon sweep experiments
- Weight analysis (monotonic branch)
- Feature importance comparison

### E5_Arena_Simulation.ipynb
- Multi-round adaptive attack simulation
- Plot robustness degradation over rounds
- Compare defense strategies
- Identify survival patterns

### E6_SHAP_Vulnerability.ipynb
- SHAP analysis for each model
- Identify high-importance features
- Map to attackable vs protected groups
- Before/after defense comparison

### E7_Robustness_Gate.ipynb
- Implement all 8 requirements
- Compute pass/fail per model
- Generate deployment report
- Sensitivity analysis on thresholds

### E8_Problem_Space.ipynb (Advanced)
- Problem-space attack simulation
- Binary modification experiments
- Functionality preservation testing
- Real-world attack scenarios

## 🚀 How to Use

### Start Jupyter
```powershell
# From project root
jupyter notebook

# Or Jupyter Lab
jupyter lab
```

### Create a New Notebook
1. Navigate to `notebooks/` folder
2. Click "New" → "Python 3"
3. Import project modules:
   ```python
   import sys
   sys.path.append('..')
   
   from models.shieldnet import ShieldNet
   import numpy as np
   import pandas as pd
   import matplotlib.pyplot as plt
   ```

### Load Data
```python
# Load preprocessed data
import numpy as np

X_train = np.load('../data/X_train.npy')
y_train = np.load('../data/y_train.npy')
X_test = np.load('../data/X_test.npy')
y_test = np.load('../data/y_test.npy')

print(f"Train: {X_train.shape}, Test: {X_test.shape}")
```

### Load Trained Models
```python
import pickle
import torch

# Sklearn models
with open('../models/lr_model.pkl', 'rb') as f:
    lr_model = pickle.load(f)

# PyTorch models
from models.shieldnet import ShieldNet

shieldnet = ShieldNet(
    num_attackable_features=1398,
    num_protected_features=983
)
shieldnet.load_state_dict(torch.load('../models/shieldnet_model.pth'))
shieldnet.eval()
```

## 📊 Visualization Examples

### Model Comparison
```python
import pandas as pd
import seaborn as sns
import matplotlib.pyplot as plt

# Load results
results = pd.read_csv('../reports/model_comparison_clean.csv', index_col=0)

# Bar plot
fig, ax = plt.subplots(figsize=(10, 6))
results['accuracy'].plot(kind='barh', ax=ax)
ax.set_xlabel('Accuracy')
ax.set_title('Model Comparison: Clean Accuracy')
plt.tight_layout()
plt.show()
```

### Transfer Matrix
```python
import numpy as np
import seaborn as sns

# Simulated transfer matrix
models = ['LR', 'RF', 'XGB', 'MLP', 'AdvMLP', 'MonoXGB', 'ShieldNet']
transfer_matrix = np.random.rand(7, 7) * 0.5 + 0.3

# Heatmap
plt.figure(figsize=(10, 8))
sns.heatmap(transfer_matrix, 
            xticklabels=models, 
            yticklabels=models,
            annot=True, 
            fmt='.2f',
            cmap='YlOrRd')
plt.xlabel('Target Model')
plt.ylabel('Source Model (attack crafted on)')
plt.title('Attack Transfer Matrix')
plt.tight_layout()
plt.show()
```

### Epsilon Trade-off
```python
epsilons = [0.0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5]
accuracies = [0.85, 0.88, 0.92, 0.93, 0.94, 0.95, 0.96]
robustness = [0.95, 0.92, 0.86, 0.82, 0.76, 0.68, 0.55]

plt.figure(figsize=(10, 6))
plt.plot(epsilons, accuracies, 'o-', label='Clean Accuracy', linewidth=2)
plt.plot(epsilons, robustness, 's-', label='Adversarial Robustness', linewidth=2)
plt.xlabel('Epsilon (ε)')
plt.ylabel('Performance')
plt.title('ShieldNet: Robustness vs Accuracy Trade-off')
plt.legend()
plt.grid(True, alpha=0.3)
plt.tight_layout()
plt.show()
```

## 💡 Tips

1. **Save your notebooks** regularly
2. **Clear outputs** before committing to git
3. **Use markdown cells** to document your analysis
4. **Export to HTML** for sharing: File → Download as → HTML
5. **Restart kernel** if imports fail: Kernel → Restart & Clear Output

## 🎓 For Your Report

Export key notebooks as HTML or PDF and include in your final submission:

```powershell
# Convert notebook to HTML
jupyter nbconvert --to html E1_Clean_Comparison.ipynb

# Convert to PDF (requires LaTeX)
jupyter nbconvert --to pdf E1_Clean_Comparison.ipynb
```

Happy analyzing! 📊
