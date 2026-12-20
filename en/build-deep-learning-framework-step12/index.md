---
title: "Build Deep Learning Framework:Step12 Improvement of Variable Length Parameter"
author: "tanwubin"
date: "2025-03-12T20:29:02+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step12/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step12/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step12"
lang: "en"
tags: ["Deep_Learning_Framework"]
series: ["Deep_Learning_Framework"]
reading_minutes: 2
source: BlogSparkBigBang — AI-Era Blog
---



We have two main improvements: making the function easier to use and making the function easier to implement.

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
    def __call__(self, *inputs):
        xs = [x.data for x in inputs]
        ys = self.forward(*xs)
        if not isinstance(ys, tuple):
            ys = (ys,)
        outputs = [Variable(as_array(y)) for y in ys]

        for output in outputs:
            output.set_creator(self)
        self.inputs = inputs
        self.outputs = outputs
        return outputs if len(outputs) > 1 else outputs[0]

    def forward(self, xs):
        raise NotImplementedError()

    def backward(self, gys):
        raise NotImplementedError()


class Add(Function):
    def forward(self, x0, x1):
        y = x0 + x1
        return y


def add(x0, x1):
    return Add()(x0, x1)


x0 = Variable(np.array(2))
x1 = Variable(np.array(3))
y = add(x0, x1)
print(y.data)
```
The outputs:
```shell
(deep-learning-from-scratch-3) D:\project\deep-learning-from-scratch-3>python steps\step12.py
5
```


<!--
  来源: Build Deep Learning Framework:Step12 Improvement of Variable Length Parameter — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step12/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
