"""
Setup script for AdversarialShield
"""

from setuptools import setup, find_packages

with open("README.md", "r", encoding="utf-8") as fh:
    long_description = fh.read()

with open("requirements.txt", "r", encoding="utf-8") as fh:
    requirements = [line.strip() for line in fh if line.strip() and not line.startswith("#")]

setup(
    name="adversarialshield",
    version="1.0.0",
    author="Shanmukha",
    description="Adversarial Machine Learning Defense for Robust Malware Detection",
    long_description=long_description,
    long_description_content_type="text/markdown",
    url="https://github.com/shanmukha/adversarialshield",
    packages=find_packages(),
    classifiers=[
        "Development Status :: 4 - Beta",
        "Intended Audience :: Science/Research",
        "Intended Audience :: Education",
        "Topic :: Scientific/Engineering :: Artificial Intelligence",
        "Topic :: Security",
        "License :: OSI Approved :: MIT License",
        "Programming Language :: Python :: 3",
        "Programming Language :: Python :: 3.8",
        "Programming Language :: Python :: 3.9",
        "Programming Language :: Python :: 3.10",
        "Programming Language :: Python :: 3.11",
    ],
    python_requires=">=3.8",
    install_requires=requirements,
    entry_points={
        "console_scripts": [
            "adversarialshield-prepare=scripts.prepare_data:main",
            "adversarialshield-train=scripts.train_models:main",
            "adversarialshield-attack=scripts.run_attacks:main",
            "adversarialshield-arena=scripts.run_arena:main",
            "adversarialshield-dashboard=dashboard.app:main",
        ],
    },
)
