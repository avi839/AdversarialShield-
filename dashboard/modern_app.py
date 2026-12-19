"""
AdversarialShield - Modern Research Dashboard

Inspired by modern web design patterns with:
- Dark theme with gradient backgrounds
- Animated particles and mesh gradients
- Glassmorphism effects
- Smooth animations and transitions
- 3D card effects
- Responsive design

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
    page_title="AdversarialShield | Research Dashboard",
    page_icon="🛡️",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Custom CSS for modern design
st.markdown("""
<style>
    /* Import modern fonts */
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Fira+Code:wght@400;500;600&display=swap');
    
    /* Global styles */
    * {
        font-family: 'Inter', sans-serif;
    }
    
    /* Hide Streamlit branding */
    #MainMenu {visibility: hidden;}
    footer {visibility: hidden;}
    header {visibility: hidden;}
    
    /* Main container with animated gradient background */
    .stApp {
        background: linear-gradient(135deg, #0a0e27 0%, #1a1f3a 50%, #0f1419 100%);
        background-size: 400% 400%;
        animation: gradientShift 15s ease infinite;
    }
    
    @keyframes gradientShift {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
    }
    
    /* Animated particles overlay */
    .stApp::before {
        content: '';
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-image: 
            radial-gradient(2px 2px at 20% 30%, rgba(99, 102, 241, 0.3), transparent),
            radial-gradient(2px 2px at 60% 70%, rgba(59, 130, 246, 0.3), transparent),
            radial-gradient(2px 2px at 50% 50%, rgba(139, 92, 246, 0.3), transparent),
            radial-gradient(2px 2px at 80% 10%, rgba(6, 182, 212, 0.3), transparent);
        background-size: 200% 200%;
        animation: particleFloat 20s ease-in-out infinite;
        pointer-events: none;
        z-index: 0;
    }
    
    @keyframes particleFloat {
        0%, 100% { background-position: 0% 0%, 100% 100%, 50% 50%, 80% 20%; }
        50% { background-position: 100% 100%, 0% 0%, 30% 70%, 20% 80%; }
    }
    
    /* Glassmorphism cards */
    .glass-card {
        background: rgba(255, 255, 255, 0.05);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border-radius: 20px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 2rem;
        margin: 1rem 0;
        box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
        transition: all 0.3s ease;
        position: relative;
        overflow: hidden;
    }
    
    .glass-card::before {
        content: '';
        position: absolute;
        top: 0;
        left: -100%;
        width: 100%;
        height: 100%;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
        transition: left 0.5s;
    }
    
    .glass-card:hover::before {
        left: 100%;
    }
    
    .glass-card:hover {
        transform: translateY(-5px);
        box-shadow: 0 12px 48px 0 rgba(99, 102, 241, 0.3);
        border-color: rgba(99, 102, 241, 0.5);
    }
    
    /* Hero section */
    .hero-title {
        font-size: 4.5rem;
        font-weight: 800;
        background: linear-gradient(135deg, #60a5fa 0%, #a78bfa 50%, #06b6d4 100%);
        background-size: 200% auto;
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        animation: gradientText 3s ease infinite;
        text-align: center;
        margin-bottom: 0.5rem;
        line-height: 1.2;
        letter-spacing: -0.02em;
    }
    
    @keyframes gradientText {
        0%, 100% { background-position: 0% center; }
        50% { background-position: 100% center; }
    }
    
    .hero-subtitle {
        font-size: 1.5rem;
        font-weight: 300;
        color: rgba(255, 255, 255, 0.7);
        text-align: center;
        margin-bottom: 3rem;
        letter-spacing: 0.05em;
    }
    
    .hero-badge {
        display: inline-block;
        background: rgba(99, 102, 241, 0.2);
        border: 1px solid rgba(99, 102, 241, 0.5);
        border-radius: 50px;
        padding: 0.5rem 1.5rem;
        font-size: 0.9rem;
        font-weight: 500;
        color: #a78bfa;
        margin: 0.5rem;
        backdrop-filter: blur(10px);
    }
    
    /* Metric cards */
    .metric-card {
        background: linear-gradient(135deg, rgba(99, 102, 241, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%);
        border-radius: 16px;
        padding: 1.5rem;
        border: 1px solid rgba(99, 102, 241, 0.2);
        transition: all 0.3s ease;
        position: relative;
        overflow: hidden;
    }
    
    .metric-card:hover {
        transform: scale(1.05) rotateY(5deg);
        box-shadow: 0 20px 60px rgba(99, 102, 241, 0.4);
    }
    
    .metric-value {
        font-size: 2.5rem;
        font-weight: 700;
        background: linear-gradient(135deg, #60a5fa, #a78bfa);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
    }
    
    .metric-label {
        font-size: 0.9rem;
        color: rgba(255, 255, 255, 0.6);
        text-transform: uppercase;
        letter-spacing: 0.1em;
        margin-top: 0.5rem;
    }
    
    /* Sidebar styling */
    [data-testid="stSidebar"] {
        background: linear-gradient(180deg, rgba(10, 14, 39, 0.95) 0%, rgba(15, 20, 25, 0.95) 100%);
        backdrop-filter: blur(10px);
        border-right: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    [data-testid="stSidebar"] h1 {
        color: #a78bfa !important;
        font-size: 1.5rem !important;
        font-weight: 600 !important;
    }
    
    /* Buttons */
    .stButton > button {
        background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
        color: white;
        border: none;
        border-radius: 12px;
        padding: 0.75rem 2rem;
        font-weight: 600;
        font-size: 1rem;
        transition: all 0.3s ease;
        box-shadow: 0 4px 15px rgba(99, 102, 241, 0.4);
    }
    
    .stButton > button:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 25px rgba(99, 102, 241, 0.6);
        background: linear-gradient(135deg, #7c3aed 0%, #a855f7 100%);
    }
    
    /* Select boxes */
    .stSelectbox > div > div {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        color: white;
    }
    
    /* Tabs */
    .stTabs [data-baseweb="tab-list"] {
        background: rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 0.5rem;
        gap: 0.5rem;
    }
    
    .stTabs [data-baseweb="tab"] {
        background: transparent;
        border-radius: 8px;
        color: rgba(255, 255, 255, 0.6);
        font-weight: 500;
        padding: 0.75rem 1.5rem;
        transition: all 0.3s ease;
    }
    
    .stTabs [aria-selected="true"] {
        background: linear-gradient(135deg, #6366f1, #8b5cf6);
        color: white;
    }
    
    /* Dataframes */
    .stDataFrame {
        background: rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    /* Plotly charts */
    .js-plotly-plot {
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.03) !important;
    }
    
    /* Text colors */
    h1, h2, h3, h4, h5, h6 {
        color: rgba(255, 255, 255, 0.95) !important;
    }
    
    p, li, span {
        color: rgba(255, 255, 255, 0.8) !important;
    }
    
    /* Code blocks */
    code {
        background: rgba(99, 102, 241, 0.1);
        border: 1px solid rgba(99, 102, 241, 0.3);
        border-radius: 6px;
        padding: 0.2rem 0.5rem;
        color: #a78bfa;
        font-family: 'Fira Code', monospace;
    }
    
    /* Success/Warning/Error boxes */
    .stSuccess, .stWarning, .stError, .stInfo {
        border-radius: 12px;
        border-left-width: 4px;
        backdrop-filter: blur(10px);
    }
    
    /* Scrollbar */
    ::-webkit-scrollbar {
        width: 10px;
        height: 10px;
    }
    
    ::-webkit-scrollbar-track {
        background: rgba(255, 255, 255, 0.05);
    }
    
    ::-webkit-scrollbar-thumb {
        background: linear-gradient(135deg, #6366f1, #8b5cf6);
        border-radius: 10px;
    }
    
    ::-webkit-scrollbar-thumb:hover {
        background: linear-gradient(135deg, #7c3aed, #a855f7);
    }
    
    /* Fade-in animation */
    @keyframes fadeIn {
        from {
            opacity: 0;
            transform: translateY(20px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
    
    .fade-in {
        animation: fadeIn 0.6s ease-out;
    }
    
    /* Floating animation */
    @keyframes float {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-10px); }
    }
    
    .float {
        animation: float 3s ease-in-out infinite;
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


def render_hero():
    """Render hero section."""
    st.markdown("""
        <div class="fade-in" style="text-align: center; padding: 4rem 0 2rem 0;">
            <div class="float">
                <h1 class="hero-title">🛡️ AdversarialShield</h1>
            </div>
            <p class="hero-subtitle">Research-Grade Adversarial ML Defense</p>
            <div>
                <span class="hero-badge">🔬 Conference-Quality</span>
                <span class="hero-badge">⚡ Real EMBER Dataset</span>
                <span class="hero-badge">🎯 7 Models</span>
                <span class="hero-badge">⚔️ 4 Attacks</span>
            </div>
        </div>
    """, unsafe_allow_html=True)


def render_metrics_grid(results_df):
    """Render metrics grid with glassmorphism cards."""
    if results_df is None:
        st.warning("⏳ No results yet. Train models first: `python scripts/train_models.py`")
        return
    
    st.markdown('<div class="glass-card fade-in">', unsafe_allow_html=True)
    st.markdown("### 📊 Performance Metrics")
    
    col1, col2, col3, col4 = st.columns(4)
    
    with col1:
        best_acc = results_df["accuracy"].max()
        st.markdown(f"""
            <div class="metric-card">
                <div class="metric-value">{best_acc:.1%}</div>
                <div class="metric-label">Best Accuracy</div>
            </div>
        """, unsafe_allow_html=True)
    
    with col2:
        avg_acc = results_df["accuracy"].mean()
        st.markdown(f"""
            <div class="metric-card">
                <div class="metric-value">{avg_acc:.1%}</div>
                <div class="metric-label">Average Accuracy</div>
            </div>
        """, unsafe_allow_html=True)
    
    with col3:
        best_auc = results_df["roc_auc"].max()
        st.markdown(f"""
            <div class="metric-card">
                <div class="metric-value">{best_auc:.1%}</div>
                <div class="metric-label">Best ROC-AUC</div>
            </div>
        """, unsafe_allow_html=True)
    
    with col4:
        num_models = len(results_df)
        st.markdown(f"""
            <div class="metric-card">
                <div class="metric-value">{num_models}</div>
                <div class="metric-label">Models Trained</div>
            </div>
        """, unsafe_allow_html=True)
    
    st.markdown('</div>', unsafe_allow_html=True)


def render_model_comparison(results_df):
    """Render model comparison with modern charts."""
    st.markdown('<div class="glass-card fade-in">', unsafe_allow_html=True)
    st.markdown("### 🏆 Model Comparison")
    
    if results_df is None:
        st.info("Train models to see comparison")
        st.markdown('</div>', unsafe_allow_html=True)
        return
    
    # Create modern bar chart
    fig = go.Figure()
    
    fig.add_trace(go.Bar(
        x=results_df.index,
        y=results_df["accuracy"],
        name="Accuracy",
        marker=dict(
            color=results_df["accuracy"],
            colorscale=[[0, '#6366f1'], [0.5, '#8b5cf6'], [1, '#06b6d4']],
            line=dict(color='rgba(255,255,255,0.2)', width=1)
        ),
        text=[f'{val:.1%}' for val in results_df["accuracy"]],
        textposition='outside',
    ))
    
    fig.update_layout(
        template='plotly_dark',
        paper_bgcolor='rgba(0,0,0,0)',
        plot_bgcolor='rgba(0,0,0,0)',
        font=dict(family='Inter', color='rgba(255,255,255,0.8)'),
        xaxis=dict(showgrid=False),
        yaxis=dict(showgrid=True, gridcolor='rgba(255,255,255,0.1)'),
        height=400,
        margin=dict(t=20, b=20, l=20, r=20)
    )
    
    st.plotly_chart(fig, use_container_width=True)
    
    st.markdown('</div>', unsafe_allow_html=True)


def main():
    """Main dashboard."""
    
    # Hero section
    render_hero()
    
    # Load results
    results_df = load_results()
    
    # Metrics grid
    render_metrics_grid(results_df)
    
    # Sidebar
    st.sidebar.markdown("## 🎯 Navigation")
    page = st.sidebar.radio(
        "Select Page",
        ["🏠 Overview", "📊 Models", "⚔️ Attacks", "🎮 Arena", "🚦 Gate"],
        label_visibility="collapsed"
    )
    
    # Main content
    if page == "🏠 Overview":
        st.markdown('<div class="glass-card fade-in">', unsafe_allow_html=True)
        st.markdown("### 🎯 Project Overview")
        st.markdown("""
        **AdversarialShield** is a research-grade adversarial machine learning defense system featuring:
        
        - 🧠 **Novel ShieldNet Architecture**: Relaxed-monotonic neural network
        - 📊 **Real EMBER Dataset**: 1.1M industry-standard malware samples  
        - ⚔️ **4 State-of-the-Art Attacks**: FGSM, PGD, C&W, Constrained
        - 🎮 **Adaptive Arena**: Multi-round Red vs Blue simulation
        - 🚦 **Robustness Gate**: Pass/fail deployment certification
        
        > **Key Insight**: High accuracy is not security. Security is accuracy that survives an attacker.
        """)
        st.markdown('</div>', unsafe_allow_html=True)
        
        render_model_comparison(results_df)
    
    elif page == "📊 Models":
        st.markdown('<div class="glass-card fade-in">', unsafe_allow_html=True)
        st.markdown("### 📊 Model Details")
        
        if results_df is not None:
            st.dataframe(results_df.style.format("{:.2%}"), use_container_width=True)
        else:
            st.info("Run: `python scripts/train_models.py`")
        
        st.markdown('</div>', unsafe_allow_html=True)
    
    elif page == "⚔️ Attacks":
        st.markdown('<div class="glass-card fade-in">', unsafe_allow_html=True)
        st.markdown("### ⚔️ Attack Suite")
        st.markdown("""
        **Implemented Attacks**:
        1. **FGSM**: Fast Gradient Sign Method
        2. **PGD**: Projected Gradient Descent (strongest)
        3. **C&W**: Carlini & Wagner L2 optimization
        4. **Constrained**: Problem-space add-only attack
        
        Run: `python scripts/run_attacks.py`
        """)
        st.markdown('</div>', unsafe_allow_html=True)
    
    elif page == "🎮 Arena":
        st.markdown('<div class="glass-card fade-in">', unsafe_allow_html=True)
        st.markdown("### 🎮 Red vs Blue Arena")
        st.markdown("""
        **Multi-Round Simulation**:
        - Red Team: Adaptive attacks
        - Blue Team: Adversarial training
        - 5 rounds of cat-and-mouse
        
        Run: `python scripts/run_arena.py`
        """)
        st.markdown('</div>', unsafe_allow_html=True)
    
    elif page == "🚦 Gate":
        st.markdown('<div class="glass-card fade-in">', unsafe_allow_html=True)
        st.markdown("### 🚦 Robustness Gate")
        st.markdown("""
        **Deployment Requirements**:
        - ✅ R1: Clean accuracy ≥ 90%
        - ✅ R2: Attack resistance ≥ 70%
        - ✅ R3: Arena survival ≥ 60%
        - ✅ R4: False positive ≤ 5%
        - ✅ R5: Transfer resistance ≥ 60%
        """)
        st.markdown('</div>', unsafe_allow_html=True)
    
    # Footer
    st.markdown("---")
    st.markdown("""
        <div style="text-align: center; color: rgba(255,255,255,0.5); padding: 2rem;">
            <p>🛡️ AdversarialShield | Research-Grade ML Defense</p>
            <p>Shanmukha • Chanakya University • BCA Honours</p>
        </div>
    """, unsafe_allow_html=True)


if __name__ == "__main__":
    main()
