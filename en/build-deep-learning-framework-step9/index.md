---
title: "Build Deep Learning Framework:Step9 Make functions easier to use"
author: "tanwubin"
date: "2025-02-26T19:56:06+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step9/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step9/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step9"
lang: "en"
tags: ["Deep_Learning_Framework"]
series: ["Deep_Learning_Framework"]
reading_minutes: 2
source: BlogSparkBigBang — AI-Era Blog
---

```python
import numpy as np


class Variable:
    def __init__(self, data):
        if data is not None:
            if not isinstance(data, np.ndarray):
                raise TypeError('{} is not supported'.format(type(data)))

        self.data = data
        self.grad = None
        self.creator = None

    def set_creator(self, func):
        self.creator = func

    def backward(self):
        if self.grad is None:
            self.grad = np.ones_like(self.data)

        funcs = [self.creator]
        while funcs:
            f = funcs.pop()
            x, y = f.input, f.output
            x.grad = f.backward(y.grad)

            if x.creator is not None:
                funcs.append(x.creator)


def as_array(x):
    if np.isscalar(x):
        return np.array(x)
    return x


class Function:
    def __call__(self, input):
        x = input.data
        y = self.forward(x)
        output = Variable(as_array(y))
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


def square(x):
    return Square()(x)


def exp(x):
    return Exp()(x)


x = Variable(np.array(0.5))
y = square(exp(square(x)))
y.backward()
print(x.grad)


x = Variable(np.array(1.0))  # OK
x = Variable(None)  # OK
x = Variable(1.0)  # NG
```

```shell
(deep-learning-from-scratch-3) D:\project\deep-learning-from-scratch-3>python steps\step09.py
3.297442541400256
Traceback (most recent call last):
  File "D:\project\deep-learning-from-scratch-3\steps\step09.py", line 92, in <module>
    x = Variable(1.0)  # NG
        ^^^^^^^^^^^^^
  File "D:\project\deep-learning-from-scratch-3\steps\step09.py", line 8, in __init__
    raise TypeError('{} is not supported'.format(type(data)))
TypeError: <class 'float'> is not supported
```


<!--
  来源: Build Deep Learning Framework:Step9 Make functions easier to use — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step9/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
