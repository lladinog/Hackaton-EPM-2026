import math

import numpy as np


def normal_cdf(z: np.ndarray) -> np.ndarray:
    values = np.asarray(z, dtype=float)
    return 0.5 * (1.0 + np.vectorize(math.erf)(values / math.sqrt(2.0)))


def sigmoid(x: np.ndarray) -> np.ndarray:
    values = np.asarray(x, dtype=float)
    return 1.0 / (1.0 + np.exp(-values))
