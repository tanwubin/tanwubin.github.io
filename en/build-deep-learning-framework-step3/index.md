---
title: "Build Deep Learning Framework:Step3 Continuous calling of functions"
author: "tanwubin"
date: "2025-02-12T11:45:25+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step3/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step3/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step3"
lang: "en"
tags: ["Deep_Learning_Framework"]
series: ["Deep_Learning_Framework"]
reading_minutes: 1
source: BlogSparkBigBang — AI-Era Blog
---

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
        return output

    def forward(self, x):
        raise NotImplementedError()

class Square(Function):
    def forward(self, x):
        return x ** 2

class Exp(Function):
    def forward(self, x):
        return np.exp(x)

A = Square()
B = Exp()
C = Square()

x = Variable(np.array(0.5))
a = A(x)
b = B(a)
y = C(b)
print(y.data)
```
> Continuous calling prepares for efficient calculation of the derivative of each variable, and the algorithm behind it is called backpropagation algorithm


<!--
  来源: Build Deep Learning Framework:Step3 Continuous calling of functions — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step3/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
