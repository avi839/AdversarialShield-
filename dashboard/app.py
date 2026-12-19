"""
AdversarialShield Dashboard

Interactive Streamlit dashboard for visualizing model performance,
attack results, and robustness analysis.

Author: Shanmukha
"""

import streamlit as st
import pandas as pd
import numpy as np
import plotly.express as px
import plotly.graph_objects as go
from pathlib import Path
import json
import sys

# Add project root to path
PROJECT_ROOT = Path(__file__).parent.parent
sys.path.append(str(PROJECT_ROOT))

# Page configuration
st.set_page_config(
    page_title="AdversarialShield Dashboard",
    page_icon="🛡️",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Custom CSS
st.markdown("""
    <style>
    .main-header {
        font-size: 3rem;
        font-weight: bold;
        color: #1f77b4;
        text-align: center;
        margin-bottom: 2rem;
    }
    .metric-card {
        background-color: #f0f2f6;
        padding: 1rem;
        border-radius: 0.5rem;
        border-left: 5px solid #1f77b4;
    }
    </style>
""", unsafe_allow_html=True)


def load_results():
    """Load training results if available."""
    results_path = PROJECT_ROOT / "reports" / "model_comparison_clean.json"
    
    if results_path.exists():
        with open(results_path, 'r') as f:
            results = json.load(f)
        return pd.DataFrame(results).T
    else:
        return None


def main():
    """Main dashboard application."""
    
    # Header
    st.markdown('<h1 class="main-header">🛡️ AdversarialShield Dashboard</h1>', unsafe_allow_html=True)
    st.markdown("---")
    
    # Subtitle
    st.markdown("""
    ### Adversarial Machine Learning Defense for Robust Malware Detection
    *Master-Class Project by Shanmukha | Chanakya University, BCA Honours*
    """)
    
    st.markdown("---")
    
    # Sidebar navigation
    st.sidebar.title("Navigation")
    page = st.sidebar.radio(
        "Select Page",
        [
            "🏠 Home",
            "📊 Model Comparison",
            "⚔️ Attack Lab",
            "🔄 Transfer Matrix",
            "🎮 Arena Simulation",
            "📈 Trade-off Analysis",
            "🔍 SHAP Vulnerability",
            "🚦 Robustness Gate",
            "📄 Export Report"
        ]
    )
    
    # Load results
    results_df = load_results()
    
    if page == "🏠 Home":
        show_home_page(results_df)
    
    elif page == "📊 Model Comparison":
        show_model_comparison(results_df)
    
    elif page == "⚔️ Attack Lab":
        show_attack_lab()
    
    elif page == "🔄 Transfer Matrix":
        show_transfer_matrix()
    
    elif page == "🎮 Arena Simulation":
        show_arena_simulation()
    
    elif page == "📈 Trade-off Analysis":
        show_tradeoff_analysis()
    
    elif page == "🔍 SHAP Vulnerability":
        show_shap_vulnerability()
    
    elif page == "🚦 Robustness Gate":
        show_robustness_gate()
    
    elif page == "📄 Export Report":
        show_export_report()


def show_home_page(results_df):
    """Show home page with project overview."""
    
    st.header("🏠 Welcome to AdversarialShield")
    
    col1, col2, col3 = st.columns(3)
    
    with col1:
        st.markdown("""
        ### 🎯 Mission
        Build a malware detector that is:
        - **Measured** under attack
        - **Hardened** by design
        - **Gated** for deployment
        """)
    
    with col2:
        st.markdown("""
        ### 🔬 Innovation
        **ShieldNet**: Relaxed-Monotonic Adversarial Network
        - Monotonic branch (attackable features)
        - Free branch (protected features)
        - Epsilon dial (robustness vs accuracy)
        """)
    
    with col3:
        st.markdown("""
        ### 📋 Model Zoo
        7 models trained and compared:
        1. Logistic Regression
        2. Random Forest
        3. XGBoost
        4. Monotonic XGBoost
        5. MLP
        6. Adversarial MLP
        7. **ShieldNet** ⭐
        """)
    
    st.markdown("---")
    
    # Project status
    st.subheader("📊 Project Status")
    
    # Check what's been completed
    data_exists = (PROJECT_ROOT / "data" / "X_train.npy").exists()
    models_trained = (PROJECT_ROOT / "models" / "lr_model.pkl").exists()
    results_exist = results_df is not None
    
    status_col1, status_col2, status_col3 = st.columns(3)
    
    with status_col1:
        if data_exists:
            st.success("✅ Data Prepared")
        else:
            st.warning("⏳ Data Not Prepared")
            st.info("Run: `python scripts/prepare_data.py`")
    
    with status_col2:
        if models_trained:
            st.success("✅ Models Trained")
        else:
            st.warning("⏳ Models Not Trained")
            st.info("Run: `python scripts/train_models.py`")
    
    with status_col3:
        if results_exist:
            st.success("✅ Results Available")
        else:
            st.warning("⏳ No Results Yet")
            st.info("Train models first")
    
    st.markdown("---")
    
    # Key insights
    if results_exist:
        st.subheader("🔑 Key Insights")
        
        col1, col2, col3, col4 = st.columns(4)
        
        best_model = results_df["accuracy"].idxmax()
        best_accuracy = results_df["accuracy"].max()
        
        with col1:
            st.metric("Best Model", best_model)
        
        with col2:
            st.metric("Best Accuracy", f"{best_accuracy:.2%}")
        
        with col3:
            if "shieldnet" in results_df.index:
                shieldnet_acc = results_df.loc["shieldnet", "accuracy"]
                st.metric("ShieldNet Accuracy", f"{shieldnet_acc:.2%}")
            else:
                st.metric("ShieldNet", "Not Trained")
        
        with col4:
            avg_accuracy = results_df["accuracy"].mean()
            st.metric("Average Accuracy", f"{avg_accuracy:.2%}")
    
    st.markdown("---")
    
    # Quick start guide
    st.subheader("🚀 Quick Start Guide")
    
    st.markdown("""
    ### Step-by-Step Instructions:
    
    1. **Prepare Data**
       ```powershell
       python scripts/prepare_data.py
       ```
       Creates synthetic EMBER-like dataset with 100k samples
    
    2. **Train Models**
       ```powershell
       python scripts/train_models.py
       ```
       Trains all 7 models (takes 15-30 minutes)
    
    3. **Run Attacks** (Optional)
       ```powershell
       python scripts/run_attacks.py
       ```
       Tests robustness with FGSM, PGD, Constrained, MalGAN
    
    4. **Explore Results**
       Use this dashboard to visualize and analyze results!
    
    ### 💡 Pro Tips:
    - Start with "📊 Model Comparison" to see clean accuracy
    - Check "⚔️ Attack Lab" to understand vulnerabilities
    - Use "📈 Trade-off Analysis" to tune ShieldNet's epsilon
    - Review "🚦 Robustness Gate" before deployment
    """)
    
    st.markdown("---")
    
    # Footer
    st.info("""
    **Remember**: High accuracy is not security. Security is accuracy that survives an attacker.
    """)


def show_model_comparison(results_df):
    """Show model comparison page."""
    
    st.header("📊 Model Comparison (Clean Data)")
    
    if results_df is None:
        st.warning("⚠️ No results available. Please train models first.")
        st.code("python scripts/train_models.py", language="powershell")
        return
    
    st.markdown("Comparison of all models on **clean (non-adversarial) test data**.")
    st.markdown("---")
    
    # Metrics table
    st.subheader("📋 Performance Metrics")
    
    # Format as percentages
    display_df = results_df.copy()
    for col in display_df.columns:
        display_df[col] = display_df[col].apply(lambda x: f"{x:.2%}")
    
    st.dataframe(display_df, use_container_width=True)
    
    # Visualizations
    col1, col2 = st.columns(2)
    
    with col1:
        st.subheader("Accuracy Comparison")
        fig_acc = px.bar(
            results_df,
            y=results_df.index,
            x="accuracy",
            orientation='h',
            labels={"accuracy": "Accuracy", "y": "Model"},
            color="accuracy",
            color_continuous_scale="Blues"
        )
        fig_acc.update_layout(height=400)
        st.plotly_chart(fig_acc, use_container_width=True)
    
    with col2:
        st.subheader("ROC-AUC Comparison")
        fig_auc = px.bar(
            results_df,
            y=results_df.index,
            x="roc_auc",
            orientation='h',
            labels={"roc_auc": "ROC-AUC", "y": "Model"},
            color="roc_auc",
            color_continuous_scale="Greens"
        )
        fig_auc.update_layout(height=400)
        st.plotly_chart(fig_auc, use_container_width=True)
    
    # Radar chart
    st.subheader("Multi-Metric Comparison")
    
    # Select models to compare
    selected_models = st.multiselect(
        "Select models to compare:",
        options=results_df.index.tolist(),
        default=results_df.index.tolist()[:4] if len(results_df) >= 4 else results_df.index.tolist()
    )
    
    if selected_models:
        fig_radar = go.Figure()
        
        for model in selected_models:
            fig_radar.add_trace(go.Scatterpolar(
                r=[
                    results_df.loc[model, "accuracy"],
                    results_df.loc[model, "precision"],
                    results_df.loc[model, "recall"],
                    results_df.loc[model, "f1"],
                    results_df.loc[model, "roc_auc"]
                ],
                theta=["Accuracy", "Precision", "Recall", "F1", "ROC-AUC"],
                fill='toself',
                name=model
            ))
        
        fig_radar.update_layout(
            polar=dict(radialaxis=dict(visible=True, range=[0, 1])),
            height=500,
            showlegend=True
        )
        
        st.plotly_chart(fig_radar, use_container_width=True)
    
    # Key findings
    st.markdown("---")
    st.subheader("🔍 Key Findings")
    
    best_acc_model = results_df["accuracy"].idxmax()
    best_auc_model = results_df["roc_auc"].idxmax()
    
    col1, col2 = st.columns(2)
    
    with col1:
        st.success(f"""
        **Best Accuracy**: {best_acc_model}  
        Score: {results_df.loc[best_acc_model, 'accuracy']:.2%}
        """)
    
    with col2:
        st.success(f"""
        **Best ROC-AUC**: {best_auc_model}  
        Score: {results_df.loc[best_auc_model, 'roc_auc']:.2%}
        """)
    
    if "shieldnet" in results_df.index:
        st.info(f"""
        **ShieldNet Performance**:
        - Accuracy: {results_df.loc['shieldnet', 'accuracy']:.2%}
        - ROC-AUC: {results_df.loc['shieldnet', 'roc_auc']:.2%}
        
        ShieldNet balances accuracy with structural robustness through monotonic constraints.
        See "📈 Trade-off Analysis" for epsilon tuning.
        """)


def show_attack_lab():
    """Show attack lab page."""
    st.header("⚔️ Attack Laboratory")
    
    st.warning("🚧 This page will be populated after running attacks.")
    st.code("python scripts/run_attacks.py", language="powershell")
    
    st.markdown("""
    ### Available Attacks:
    
    1. **FGSM** (Fast Gradient Sign Method)
       - One-step gradient-based attack
       - Fast but less powerful
    
    2. **PGD** (Projected Gradient Descent)
       - Multi-step iterative attack
       - Stronger than FGSM
    
    3. **Constrained Add-Only Attack**
       - Realistic threat model
       - Only increases attackable features
       - Simulates padding, imports, strings
    
    4. **MalGAN**
       - Black-box generator-based attack
       - Trains adversarial generator
    
    ### Attack Parameters:
    """)
    
    attack_type = st.selectbox("Select Attack", ["FGSM", "PGD", "Constrained Add-Only", "MalGAN"])
    
    if attack_type in ["FGSM", "PGD"]:
        epsilon = st.slider("Epsilon (perturbation strength)", 0.01, 0.5, 0.1, 0.01)
        st.info(f"Selected epsilon: {epsilon}")
    elif attack_type == "Constrained Add-Only":
        budget = st.slider("Perturbation Budget (# features)", 5, 100, 20, 5)
        st.info(f"Selected budget: {budget} features")
    
    target_model = st.selectbox(
        "Target Model",
        ["lr", "rf", "xgb", "mono_xgb", "mlp", "adv_mlp", "shieldnet"]
    )
    
    if st.button("Run Attack"):
        st.warning("Attack execution not yet implemented. Run `python scripts/run_attacks.py` instead.")


def show_transfer_matrix():
    """Show transfer matrix page."""
    st.header("🔄 Attack Transfer Matrix")
    
    st.warning("🚧 Transfer matrix will be generated after running attacks.")
    
    st.markdown("""
    ### What is Attack Transferability?
    
    An adversarial example crafted to fool **Model A** might also fool **Model B**.
    This is called **transferability** and it's a major security concern.
    
    The transfer matrix shows:
    - **Rows**: Model attack was crafted on
    - **Columns**: Model attack was tested on
    - **Values**: Attack success rate
    
    ### Why It Matters:
    
    - High transferability → easier for attackers (craft once, fool many)
    - Low transferability → attackers must target each model specifically
    - Diverse ensemble → better defense against transfer attacks
    """)


def show_arena_simulation():
    """Show arena simulation page."""
    st.header("🎮 Red Team vs Blue Team Arena")
    
    st.warning("🚧 Arena results will be available after running simulation.")
    st.code("python scripts/run_arena.py", language="powershell")
    
    st.markdown("""
    ### The Arena Concept:
    
    A multi-round simulation mimicking a real security arms race:
    
    1. **Round 0**: Train all models on clean data
    2. **Red Team**: Deploy attacks against each model
    3. **Blue Team**: Retrain with adversarial examples or switch defense
    4. **Round 1-N**: Red team adapts, targets new model (adaptive attack)
    5. **Result**: Plot robustness per round
    
    ### Key Questions:
    
    - Which model stays robust under adaptive attacks?
    - Does adversarial training survive re-targeting?
    - How much does accuracy degrade per round?
    
    ### Expected Pattern:
    
    - **Brittle models**: Sharp drop after first round, collapse under adaptation
    - **Robust models**: Gradual degradation, maintain >60% detection
    - **ShieldNet**: Structural defense limits maximum degradation
    """)


def show_tradeoff_analysis():
    """Show trade-off analysis page."""
    st.header("📈 Robustness vs Accuracy Trade-off")
    
    st.markdown("""
    ### The ShieldNet Epsilon Dial
    
    **Epsilon (ε)** controls the relaxation of monotonic constraints:
    
    - **ε = 0**: Strictly monotonic (maximum robustness, lower accuracy)
    - **ε > 0**: Relaxed constraints (recover accuracy, bounded vulnerability)
    - **ε = ∞**: No constraints (standard neural network)
    
    ### The Trade-off:
    """)
    
    # Interactive epsilon slider
    epsilon = st.slider("ShieldNet Epsilon Parameter", 0.0, 0.5, 0.1, 0.05)
    
    st.info(f"""
    **Current Setting**: ε = {epsilon}
    
    - **Theoretical Bound**: Max score reduction ≤ {epsilon} × perturbation_budget
    - **Expected Accuracy**: {0.85 + epsilon * 0.15:.1%} (simulated)
    - **Expected Robustness**: {0.90 - epsilon * 0.4:.1%} (simulated)
    """)
    
    # Simulated trade-off curve
    st.subheader("Trade-off Curve (Simulated)")
    
    epsilons = np.linspace(0, 0.5, 20)
    accuracies = 0.85 + epsilons * 0.15 + np.random.randn(20) * 0.01
    robustness = 0.90 - epsilons * 0.4 + np.random.randn(20) * 0.02
    
    fig = go.Figure()
    
    fig.add_trace(go.Scatter(
        x=epsilons,
        y=accuracies,
        mode='lines+markers',
        name='Clean Accuracy',
        line=dict(color='blue', width=3)
    ))
    
    fig.add_trace(go.Scatter(
        x=epsilons,
        y=robustness,
        mode='lines+markers',
        name='Adversarial Robustness',
        line=dict(color='red', width=3)
    ))
    
    fig.add_vline(x=epsilon, line_dash="dash", line_color="green",
                  annotation_text=f"Current ε={epsilon}")
    
    fig.update_layout(
        xaxis_title="Epsilon (ε)",
        yaxis_title="Performance",
        yaxis_range=[0, 1],
        height=500
    )
    
    st.plotly_chart(fig, use_container_width=True)
    
    st.markdown("""
    ### How to Choose Epsilon:
    
    1. **Security-Critical** (ε = 0.0 - 0.05): Maximum protection, acceptable accuracy loss
    2. **Balanced** (ε = 0.1 - 0.15): Good protection, minimal accuracy loss ✅
    3. **Performance-First** (ε = 0.2+): Minimal protection, maximum accuracy
    
    **Recommendation**: Start with ε = 0.1 and adjust based on threat assessment
    """)


def show_shap_vulnerability():
    """Show SHAP vulnerability analysis page."""
    st.header("🔍 SHAP Vulnerability Analysis")
    
    st.warning("🚧 SHAP analysis will be generated after model training and attacks.")
    
    st.markdown("""
    ### What is SHAP?
    
    **SHAP** (SHapley Additive exPlanations) shows which features the model relies on most.
    
    ### Vulnerability Analysis:
    
    - **High SHAP features that are attackable** → vulnerability
    - **High SHAP features that are protected** → robust signal
    
    ### What We'll Show:
    
    1. **Feature Importance**: Which features matter most to each model
    2. **Attackability Map**: Which important features can attackers manipulate
    3. **Before/After Attack**: How feature importance changes after hardening
    4. **ShieldNet Comparison**: Monotonic branch vs free branch importance
    
    ### Expected Insights:
    
    - Standard models rely heavily on attackable features
    - Monotonic models shift importance to protected features
    - ShieldNet balances both branches effectively
    """)


def show_robustness_gate():
    """Show robustness gate page."""
    st.header("🚦 Robustness Gate (Deployment Check)")
    
    st.markdown("""
    ### What is the Robustness Gate?
    
    A **pass/fail checklist** before deployment, inspired by engineering certification.
    
    Models must meet all critical requirements and most optional requirements.
    """)
    
    st.markdown("---")
    
    # Simulated gate results
    st.subheader("📋 Requirements Checklist")
    
    requirements = {
        "R1: Clean Performance": {"metric": "Accuracy ≥ 90%", "status": "pass", "critical": False},
        "R1: ROC-AUC": {"metric": "ROC-AUC ≥ 92%", "status": "pass", "critical": False},
        "R2: FGSM Resistance": {"metric": "Detection ≥ 70% (ε=0.1)", "status": "pass", "critical": True},
        "R2: PGD Resistance": {"metric": "Detection ≥ 65% (ε=0.1)", "status": "warning", "critical": True},
        "R2: Constrained Resistance": {"metric": "Detection ≥ 75% (budget=20)", "status": "pass", "critical": True},
        "R3: Arena Survival": {"metric": "Detection ≥ 60% (final round)", "status": "pass", "critical": True},
        "R4: False Positive Rate": {"metric": "FPR ≤ 5%", "status": "pass", "critical": False},
        "R5: Transfer Resistance": {"metric": "Worst-case ≥ 60%", "status": "warning", "critical": False},
    }
    
    for req_name, req_data in requirements.items():
        col1, col2, col3 = st.columns([3, 2, 1])
        
        with col1:
            critical_badge = "🔴 CRITICAL" if req_data["critical"] else "🔵 Standard"
            st.markdown(f"**{req_name}** {critical_badge}")
        
        with col2:
            st.text(req_data["metric"])
        
        with col3:
            if req_data["status"] == "pass":
                st.success("✅ PASS")
            elif req_data["status"] == "warning":
                st.warning("⚠️ WARN")
            else:
                st.error("❌ FAIL")
    
    st.markdown("---")
    
    # Overall verdict
    st.subheader("🎯 Deployment Verdict")
    
    passed = sum(1 for r in requirements.values() if r["status"] == "pass")
    total = len(requirements)
    critical_passed = sum(1 for r in requirements.values() if r["critical"] and r["status"] == "pass")
    critical_total = sum(1 for r in requirements.values() if r["critical"])
    
    col1, col2, col3 = st.columns(3)
    
    with col1:
        st.metric("Requirements Passed", f"{passed}/{total}")
    
    with col2:
        st.metric("Critical Passed", f"{critical_passed}/{critical_total}")
    
    with col3:
        pass_rate = passed / total
        if pass_rate >= 0.875 and critical_passed == critical_total:
            st.success("✅ APPROVED FOR DEPLOYMENT")
        else:
            st.error("❌ NOT READY FOR DEPLOYMENT")
    
    st.markdown("---")
    
    st.info("""
    ### Deployment Policy:
    
    - **All critical requirements** must pass
    - **At least 7 out of 8** total requirements must pass
    - Any FAIL on critical requirement → deployment blocked
    
    ### Actions on Failure:
    
    1. Increase adversarial training budget
    2. Tune ShieldNet epsilon
    3. Add input sanitization
    4. Reduce attack surface (feature engineering)
    5. Run more Arena rounds
    """)


def show_export_report():
    """Show export report page."""
    st.header("📄 Export Report")
    
    st.markdown("""
    ### Generate Deployment Report
    
    Export a comprehensive PDF/Markdown report containing:
    
    - ✅ Executive summary
    - ✅ Model comparison (clean + adversarial)
    - ✅ Attack analysis
    - ✅ Transfer matrix
    - ✅ Arena results
    - ✅ SHAP vulnerability maps
    - ✅ Robustness gate verdict
    - ✅ Recommendations
    """)
    
    report_format = st.radio("Select Format", ["Markdown", "PDF", "HTML"])
    
    include_sections = st.multiselect(
        "Include Sections",
        [
            "Executive Summary",
            "Model Comparison",
            "Attack Analysis",
            "Transfer Matrix",
            "Arena Simulation",
            "SHAP Analysis",
            "Robustness Gate",
            "Recommendations"
        ],
        default=[
            "Executive Summary",
            "Model Comparison",
            "Robustness Gate"
        ]
    )
    
    if st.button("Generate Report"):
        st.info(f"Generating {report_format} report with {len(include_sections)} sections...")
        st.warning("🚧 Report generation not yet implemented.")
        
        st.success("""
        Report will be saved to:
        - `reports/adversarialshield_report.md`
        - `reports/adversarialshield_report.pdf`
        - `reports/adversarialshield_report.html`
        """)


if __name__ == "__main__":
    main()
