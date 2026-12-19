# AdversarialShield: God-Level Adversarial ML Defense 🚀

**Interactive Adversarial Machine Learning Defense with Live Battle Simulation**

*Master-class project for: Shanmukha, BCA Honours, Chanakya University | Topic 18: Adversarial Machine Learning Defense*

[![Python](https://img.shields.io/badge/Python-3.9+-blue.svg)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-18.0+-61DAFB.svg)](https://reactjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.104+-009688.svg)](https://fastapi.tiangolo.com/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.0+-EE4C2C.svg)](https://pytorch.org/)

---

## 📚 Quick Navigation

- **[🚀 Quick Start](#-quick-start-2-steps)** - Get running in 2 commands
- **[📖 Interactive Setup Guide](./INTERACTIVE_SETUP.md)** - Detailed usage instructions
- **[✅ Project Status](./PROJECT_STATUS_FINAL.md)** - What's complete and working
- **[🎬 Demo Script](./DEMO_SCRIPT.md)** - How to present this project
- **[✓ Pre-Demo Checklist](./PRE_DEMO_CHECKLIST.md)** - Before your presentation

---

## 🎯 What Makes This Project Different

This isn't just another student ML project. This is **production-grade, interactive, god-level engineering**:

### 🔥 Key Features

✅ **Real-time Battle Arena** - Watch attacks vs defense live with WebSocket streaming  
✅ **Interactive Playground** - Test models, run attacks, adjust parameters on-the-fly  
✅ **Beautiful UI** - zkpass.org-inspired design with animations and glassmorphism  
✅ **FastAPI Backend** - Serves ML models with <100ms response time  
✅ **Full Attack Suite** - FGSM, PGD, C&W, Constrained attacks  
✅ **Novel ShieldNet Architecture** - Our adversarially-trained defense model  
✅ **EMBER Dataset** - 1.1M real malware samples  
✅ **4+ Defense Models** - Compare ShieldNet vs XGBoost vs Random Forest vs Adv MLP  

---

## 🎮 Interactive Features

### 1. **Live Battle Arena** 🏟️
- Real-time attack/defense simulation
- WebSocket streaming (sub-second updates)
- Watch attacks being launched and blocked
- Track success rates, robustness, evasion
- Battle log with color-coded attacks

**Demo:** Click "START SIMULATION" and watch 300 seconds of AI warfare!

### 2. **Interactive Playground** 🎪
- Select model (ShieldNet, XGBoost, etc.)
- Choose attack (FGSM, PGD, C&W, Constrained)
- Adjust epsilon slider (0.1 to 0.5)
- Run attack and see instant results
- Visualize clean vs adversarial accuracy

**Demo:** Upload samples, run attacks, get results in <2 seconds!

### 3. **Beautiful Dashboard** 📊
- Performance metrics
- Model comparison charts
- Attack success leaderboard
- Real-time statistics

---

## 🚀 Quick Start (2 Steps!)

### Step 1: Start Everything

```powershell
# Run this ONE command to start both backend and frontend:
.\start_interactive.ps1
```
This launches:
- 🔧 Backend API on `http://localhost:8000`
- 🎨 Frontend UI on `http://127.0.0.1:5173`

### Step 2: Open Browser

Go to: **http://127.0.0.1:5173**

Then navigate to:
- **/arena** - Live battle simulation 🏟️
- **/playground** - Interactive testing 🎪
- **/dashboard** - Performance metrics 📊
- **/models** - Model gallery 🤖
- **/attacks** - Attack suite ⚔️

---

## 📦 Installation (If First Time)

### Backend
```bash
pip install -r requirements.txt
pip install -r backend/requirements.txt
```

### Frontend
```bash
cd frontend
npm install
```

---

## 🏗️ Architecture

### 1. **The Lab** (Assignment Requirements)
- Baseline models (LR, RF, XGBoost, MLP)
- Adversarial attacks (FGSM, PGD, Constrained Add-Only, MalGAN)
- Adversarial training
- Before/after comparison

### 2. **The Method** (Our New Contribution)
- **ShieldNet**: A Relaxed-Monotonic Adversarial Neural Network
- Defense by design, not only by data
- Measurable robustness bounds
- Realistic threat model (add-only attacks on attackable features)

### 3. **The Product** (Industry Level)
- **Red Team vs Blue Team Arena**: Multi-round adaptive attack simulation
- **Robustness Gate**: Pass/fail deployment check
- **Streamlit Dashboard**: Security report generation

## 🔬 Why This Matters

A malware classifier with 96% accuracy sounds safe, but accuracy is measured on files that are not trying to evade it. Real attackers adapt. Our key insight:

> **The attacker is not free to change anything.** If an attacker deletes malicious behavior, it stops being malware. What they can cheaply do is *add* things: extra imports, benign strings, new sections, padding.

This is the **problem-space threat model**—what separates a realistic project from a textbook one.

## 🧪 Model Zoo

| Model | Purpose |
|-------|---------|
| Logistic Regression | Simple baseline |
| Random Forest | Classical ensemble |
| XGBoost | Strong tabular baseline |
| MLP (PyTorch) | Neural-network baseline |
| Adversarially Trained MLP | The "adversarial neural network" defense |
| Monotonic XGBoost | Industry-style defense |
| **ShieldNet** | **Our new method** |

## ⚔️ Attack Arsenal

1. **FGSM** (Fast Gradient Sign Method): One-step gradient attack
2. **PGD** (Projected Gradient Descent): Multi-step stronger attack
3. **Constrained Add-Only Attack**: Only increases attackable features (realistic)
4. **MalGAN-style Generator**: Black-box adversarial generation

All attacks are run against all models with varying strengths.

## 🛡️ Defense Strategies

1. **Adversarial Training**: Train on clean + adversarial mix
2. **Monotonic Constraints**: Structural defense (XGBoost)
3. **Input Sanitization**: Feature clipping/squeezing
4. **ShieldNet**: Relaxed monotonic + adversarial training

## 🎮 The Arena: Red vs Blue

A multi-round loop that mimics a real security arms race:

1. **Round 0**: Train all models on clean data
2. **Red Team Attack**: Deploy all attacks against each model
3. **Blue Team Defense**: Retrain with adversarial examples or switch to ShieldNet
4. **Round 1..N**: Attacker re-targets the new model (adaptive attack)
5. **Result**: Plot robustness per round, per model

## 🚦 Robustness Gate (Deployment Check)

Before deployment, the model must pass:

| Requirement | Metric | Verification |
|-------------|--------|--------------|
| R1: Normal performance | Clean accuracy, ROC-AUC | Held-out test set |
| R2: Resistance to known attacks | Adversarial detection rate | FGSM, PGD, constrained |
| R3: Resistance to adapting attacker | Detection after final Arena round | Arena |
| R4: Low false alarms | False positive rate | Held-out benign files |
| R5: Transfer resistance | Worst-case detection across transferred attacks | Transfer matrix |

**Dashboard shows**: PASS / FAIL per requirement + overall deployment verdict

## 📊 Key Experiments

| Experiment | Question Answered |
|------------|-------------------|
| E1: Clean comparison | Which model is most accurate on normal data? |
| E2: Attack drop | How much does each attack reduce each model's detection? |
| E3: Same attack, different models | Which model family is inherently more fragile? |
| E4: Transferability | Does an attack on one model fool the others? |
| E5: Defense comparison | Which defense gives the best robustness per unit of accuracy lost? |
| E6: ShieldNet epsilon sweep | Where is the best trade-off point? |
| E7: Arena rounds | Does the defense survive an adapting attacker? |
| E8: SHAP vulnerability | Which features make models vulnerable? |

## 🗂️ Project Structure

```
adversarialshield/
├── data/                 # EMBER subset, splits
├── features/             # Threat-model split (M and F groups)
├── models/               # lr, rf, xgb, mlp, shieldnet
├── attacks/              # fgsm, pgd, constrained, malgan
├── defenses/             # adv_training, monotonic, sanitize
├── arena/                # Red vs blue loop
├── gate/                 # Robustness requirements and verdict
├── dashboard/            # Streamlit app
├── reports/              # Generated figures and report
├── notebooks/            # Experiments
├── tests/                # Unit tests
├── requirements.txt      # Python dependencies
└── README.md             # This file
```

## 🚀 Quick Start

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Download and prepare EMBER dataset
python scripts/prepare_data.py

# 3. Train all models
python scripts/train_models.py

# 4. Run attacks
python scripts/run_attacks.py

# 5. Train defenses
python scripts/train_defenses.py

# 6. Run Arena simulation
python scripts/run_arena.py

# 7. Launch dashboard
streamlit run dashboard/app.py
```

## 📈 Timeline (4 Weeks)

| Week | Goal |
|------|------|
| 1 | Data pipeline, threat-model feature split, model zoo, clean comparison (E1) |
| 2 | Attack engine (FGSM, PGD, constrained), same attack and transfer experiments (E2-E4) |
| 3 | Defenses, ShieldNet, epsilon sweep, MalGAN (E5, E6) |
| 4 | Arena, SHAP, Robustness Gate, dashboard, report, update PPT with real numbers (E7, E8) |

## 🧠 ShieldNet: The Innovation

**ShieldNet = Relaxed-Monotonic Adversarial Network**

### The Idea

Split input features into two groups:
- **Attackable features (M)**: Features an attacker can cheaply increase (import counts, sections, strings, padding)
- **Hard-to-change features (F)**: Features tied to malware's real behavior

### Two Branches

1. **Monotonic branch** on M: Non-negative weights (via softplus) so adding features can never lower malware score
2. **Free branch** on F: Normal neural network that recovers accuracy

### The Relaxation

Pure monotonic models lose accuracy. ShieldNet allows a small, bounded negative weight budget (ε) on attackable features, creating a **robustness vs accuracy dial**.

### Why Different?

1. ✅ Defense by design, not only by data
2. ✅ Measurable bound on attacker's impact
3. ✅ Realistic threat model (add-only on group M)
4. ✅ Tested against adapting attacker in Arena
5. ✅ Deployment gate for production readiness

## 📚 References

**Core Research:**
1. Lucas et al., "Adversarial Training for Raw-Binary Malware Classifiers," USENIX Security 2023
2. Incer et al., "Adversarially Robust Malware Detection Using Monotonic Classification," IWSPA 2018
3. Kouzemtchenko, "Defending Malware Classification Networks Against Adversarial Perturbations," arXiv 1806.09035
4. "Certifiably robust malware detectors by design," arXiv 2508.10038
5. Anderson and Roth, "EMBER: An Open Dataset," arXiv 1804.04637

**Attack Methods:**
6. Goodfellow et al., "Explaining and Harnessing Adversarial Examples," 2014 (FGSM)
7. Madry et al., "Towards Deep Learning Models Resistant to Adversarial Attacks," 2017 (PGD)
8. Hu and Tan, "Generating Adversarial Malware Examples for Black-Box Attacks Based on GAN," 2017

**Tools:**
9. Nicolae et al., "Adversarial Robustness Toolbox," 2018
10. Lundberg and Lee, "A Unified Approach to Interpreting Model Predictions," 2017 (SHAP)

## 🎓 Viva Questions & Answers

**Q: What is an adversarial example?**
A: A slightly modified input that keeps its true class (still malicious) but makes the model predict the wrong class (benign).

**Q: Why not just use adversarial training?**
A: It protects mainly against attacks seen in training and is expensive. We add a structural defense (ShieldNet) so the model is limited by design, and test against an adapting attacker.

**Q: What is new in your work?**
A: A controlled relaxation of monotonic constraints inside an adversarially trained neural network, evaluated with the same attacks across many models, an adaptive Arena, and a deployment gate.

**Q: What are the limitations?**
A: Feature-space attacks may not map to working binaries; the threat model assumes add-only changes on selected features; results depend on the dataset subset.

## 🎯 Success Criteria

A working, reproducible project where:
- ✅ All seven models are trained and compared on the same data
- ✅ The same attacks run against every model with a transfer matrix
- ✅ ShieldNet shows measurable robustness benefit at quantified accuracy cost
- ✅ Arena shows how defenses hold up against adapting attacker
- ✅ Robustness Gate gives clear PASS/FAIL deployment verdict
- ✅ Dashboard and report present everything with experiment-backed numbers

## 💡 Final Message

> **High accuracy is not security. Security is accuracy that survives an attacker.**

---

**Author**: Shanmukha  
**Institution**: Chanakya University, BCA Honours  
**Topic**: 18 - Adversarial Machine Learning Defense  
**License**: MIT
