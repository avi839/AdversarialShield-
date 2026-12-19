# Tests for AdversarialShield

This folder contains unit tests and integration tests for the project.

## 🧪 Test Structure

```
tests/
├── test_shieldnet.py          # ShieldNet model tests
├── test_data_preparation.py   # Data pipeline tests
├── test_attacks.py            # Attack implementation tests
├── test_defenses.py           # Defense mechanism tests
└── test_integration.py        # End-to-end tests
```

## 🚀 Running Tests

### Run All Tests
```powershell
pytest tests/ -v
```

### Run Specific Test File
```powershell
pytest tests/test_shieldnet.py -v
```

### Run with Coverage
```powershell
pytest tests/ --cov=models --cov=scripts --cov-report=html
```

### Run Fast Tests Only
```powershell
pytest tests/ -m "not slow"
```

## 📝 Writing Tests

### Example Test for ShieldNet
```python
import pytest
import torch
from models.shieldnet import ShieldNet

def test_shieldnet_initialization():
    """Test ShieldNet can be initialized."""
    model = ShieldNet(
        num_attackable_features=100,
        num_protected_features=200,
        epsilon=0.1
    )
    assert model is not None
    assert model.epsilon == 0.1

def test_shieldnet_forward_pass():
    """Test forward pass produces correct output shape."""
    model = ShieldNet(
        num_attackable_features=100,
        num_protected_features=200
    )
    
    batch_x = torch.randn(32, 300)  # 100 + 200
    output = model(batch_x)
    
    assert output.shape == (32, 1)

def test_monotonic_layer_weights():
    """Test monotonic layer has non-negative weights."""
    from models.shieldnet import MonotonicLayer
    
    layer = MonotonicLayer(10, 5, epsilon=0.0)
    
    # Forward pass to compute effective weights
    x = torch.randn(1, 10)
    _ = layer(x)
    
    # Check weights are non-negative (with epsilon=0)
    with torch.no_grad():
        effective_weights = torch.nn.functional.softplus(layer.weight_raw)
        assert (effective_weights >= 0).all()
```

## 🎯 Test Coverage Goals

- **Models**: >80% coverage
- **Data Pipeline**: >90% coverage
- **Attacks**: >70% coverage
- **Defenses**: >70% coverage

## 📊 Current Status

⏳ Tests not yet implemented (create as needed)

To add tests:
1. Create test file in `tests/`
2. Follow naming: `test_*.py`
3. Use pytest fixtures for common setups
4. Mark slow tests: `@pytest.mark.slow`

## 💡 Best Practices

1. **Test one thing** per test function
2. **Use descriptive names**: `test_shieldnet_maintains_accuracy_with_epsilon`
3. **Add docstrings** explaining what's tested
4. **Use fixtures** for common setup (models, data)
5. **Test edge cases**: empty input, very large epsilon, etc.

## 🐛 Debugging Failed Tests

```powershell
# Run with detailed output
pytest tests/test_shieldnet.py -vv

# Stop at first failure
pytest tests/ -x

# Drop into debugger on failure
pytest tests/ --pdb

# Show print statements
pytest tests/ -s
```

## 📚 Pytest Documentation

- Official docs: https://docs.pytest.org/
- Fixtures: https://docs.pytest.org/en/stable/fixture.html
- Markers: https://docs.pytest.org/en/stable/mark.html
