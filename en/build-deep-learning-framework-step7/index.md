---
title: "Build Deep Learning Framework:Step7 Auto Backpropagation"
author: "tanwubin"
date: "2025-02-23T09:13:03+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step7/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step7/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step7"
lang: "en"
tags: ["Deep_Learning_Framework"]
series: ["Deep_Learning_Framework"]
reading_minutes: 2
source: BlogSparkBigBang — AI-Era Blog
---

In step6,we must calc each fun's backward like this:
```python
y.grad = np.array(1.0)
b.grad = C.backward(y.grad)
a.grad = B.backward(b.grad)
x.grad = A.backward(a.grad)
```
if the function call graph is complex,the code will be tedious,so how to solve it?

```python
import numpy as np


class Variable:
    def __init__(self, data):
        self.data = data
        self.grad = None
        self.creator = None

    def set_creator(self, func):
        self.creator = func

    def backward(self):
        f = self.creator  # 1. Get a function
        if f is not None:
            x = f.input  # 2. Get the function's input
            x.grad = f.backward(self.grad)  # 3. Call the function's backward
            x.backward()


class Function:
    def __call__(self, input):
        x = input.data
        y = self.forward(x)
        output = Variable(y)
        output.set_creator(self)  # Set parent(function)
        self.input = input
        self.output = output  # Set output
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

you can use the following image to understand the code:

![](../assets/img/auto-backward.png)


<!--
  来源: Build Deep Learning Framework:Step7 Auto Backpropagation — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step7/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
