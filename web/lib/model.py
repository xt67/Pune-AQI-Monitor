"""Direct multi-horizon ridge regression on archived regional AQI estimates."""
import math
from statistics import fmean


def features(rows, i, field):
    if i < 24:
        return None
    history = [r[field] for r in rows[i-24:i+1]]
    if None in history:
        return None
    level = history[-1]
    angle = math.tau * (rows[i]['time'] / 3600 + 5.5) / 24
    return [1., (level-100)/50, math.sin(angle), math.cos(angle),
            math.sin(2*angle), math.cos(2*angle),
            *((level-history[-1-k])/10 for k in (1, 3, 6, 12, 24)),
            (level-fmean(history[-24:]))/20]


def fit(examples, penalty=5.):
    """Solve the small regularized normal system using Gauss-Jordan elimination."""
    cols = list(zip(*(x + [y] for x, y in examples)))
    n = len(cols)-1
    matrix = [[sum(a*b for a, b in zip(col, other)) for other in cols]
              for col in cols[:-1]]
    for i in range(1, n):
        matrix[i][i] += penalty
    # X'X + penalty is positive definite for a nonempty sample with intercept.
    for i, row in enumerate(matrix):
        pivot = row[i]
        row[:] = [v / pivot for v in row]
        for j, other in enumerate(matrix):
            if i != j:
                factor = other[i]
                other[:] = [a-factor*b for a, b in zip(other, row)]
    return [row[-1] for row in matrix]


def forecast(history, field):
    """Only pass data through the issue hour. Predict change vs the latest level."""
    end = len(history)-1
    xs = [features(history, i, field) for i in range(len(history))]
    levels = [r[field] for r in history]
    if not history or xs[-1] is None:
        return None

    def examples(horizon, through):
        return [(xs[i], levels[i+horizon]-levels[i]) for i in range(through-horizon+1)
                if xs[i] and levels[i+horizon] is not None]

    def predict(weights, i):
        v = levels[i] + sum(a*b for a, b in zip(weights, xs[i]))
        return round(min(500., max(0., v)), 1)

    # Freeze weights before the first of 72 hourly test origins. Labels in
    # training end no later than that origin. Each test input is causal.
    cutoff = end-6-71
    train = examples(6, cutoff)
    if len(train) < 168:
        return None
    weights = fit(train)
    errors = [(abs(predict(weights, i)-levels[i+6]), abs(levels[i]-levels[i+6]))
              for i in range(cutoff, end-5) if xs[i] and levels[i+6] is not None]
    scores = None
    if errors:
        scores = dict(mae=round(fmean(a for a, _ in errors), 2),
                      baseline=round(fmean(b for _, b in errors), 2), count=len(errors))
    predictions = []
    for h in range(1, 25):
        samples = examples(h, end)
        predictions.append(predict(fit(samples), end) if len(samples) >= 168 else None)
    return dict(values=predictions, evaluation=scores)
