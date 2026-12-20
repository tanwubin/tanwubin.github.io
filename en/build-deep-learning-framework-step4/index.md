---
title: "Build Deep Learning Framework:Step4 Numerical Differentiation"
author: "tanwubin"
date: "2025-02-15T15:10:22+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step4/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step4/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step4"
lang: "en"
tags: ["Deep_Learning_Framework"]
series: ["Deep_Learning_Framework"]
reading_minutes: 1
source: BlogSparkBigBang — AI-Era Blog
---

Mathematical principles of numerical differentiation:
$$
\Delta = \frac{f(x+h)-f(x-h)}{2*h}
$$

```python
import numpy as np

class Variable:
    def __init__(self, data):
        self.data = data

class Function:
    def __call__(self, input):
        x = input.data
        y = self.forward(x)
        output = Variable(y)
        self.input = input
        self.output = output
        return output

    def forward(self, x):
        raise NotImplementedError()

class Square(Function):
    def forward(self, x):
        return x ** 2

class Exp(Function):
    def forward(self, x):
        return np.exp(x)

def numerical_diff(f, x, eps=1e-4):
    x0 = Variable(x.data - eps)
    x1 = Variable(x.data + eps)
    y0 = f(x0)
    y1 = f(x1)
    return (y1.data - y0.data) / (2 * eps)

f = Square()
x = Variable(np.array(2.0))
dy = numerical_diff(f, x)
print(dy)

def f(x):
    A = Square()
    B = Exp()
    C = Square()
    return C(B(A(x)))

x = Variable(np.array(0.5))
dy = numerical_diff(f, x)
print(dy)
```

<!--
  来源: Build Deep Learning Framework:Step4 Numerical Differentiation — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step4/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
