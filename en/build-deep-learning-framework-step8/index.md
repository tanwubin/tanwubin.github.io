---
title: "Build Deep Learning Framework:Step8 Recursion to Loop"
author: "tanwubin"
date: "2025-02-25T11:54:50+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step8/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step8/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step8"
lang: "en"
tags: ["Deep_Learning_Framework"]
series: ["Deep_Learning_Framework"]
reading_minutes: 2
source: BlogSparkBigBang — AI-Era Blog
---

Change the backward method in the Variable class from recursion to loop:

```python
import numpy as np


class Variable:
    def __init__(self, data):
        self.data = data
        self.grad = None
        self.creator = None

    def set_creator(self, func):
        self.creator = func
    # from recursion to loop
    def backward(self):
        funcs = [self.creator]
        while funcs:
            f = funcs.pop()  # 1. Get a function
            x, y = f.input, f.output  # 2. Get the function's input/output
            x.grad = f.backward(y.grad)  # 3. Call the function's backward

            if x.creator is not None:
                funcs.append(x.creator)


class Function:
    def __call__(self, input):
        x = input.data
        y = self.forward(x)
        output = Variable(y)
        output.set_creator(self)
        self.input = input
        self.output = output
        return output

    def forward(self, x):
        raise NotImplementedError()

    def backward(self, gy):
        raise NotImplementedError()


class Square(Function):
    def forward(self, x):
        y = x ** 2
        return y

    def backward(self, gy):
        x = self.input.data
        gx = 2 * x * gy
        return gx


class Exp(Function):
    def forward(self, x):
        y = np.exp(x)
        return y

    def backward(self, gy):
        x = self.input.data
        gx = np.exp(x) * gy
        return gx


A = Square()
B = Exp()
C = Square()

x = Variable(np.array(0.5))
a = A(x)
b = B(a)
y = C(b)

# backward
y.grad = np.array(1.0)
y.backward()
print(x.grad)
```


<!--
  来源: Build Deep Learning Framework:Step8 Recursion to Loop — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step8/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
