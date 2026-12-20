---
title: "Build Deep Learning Framework:Step10 How to test the framework"
author: "tanwubin"
date: "2025-02-27T08:56:28+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step10/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step10/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step10"
lang: "en"
tags: ["Deep_Learning_Framework"]
series: ["Deep_Learning_Framework"]
reading_minutes: 2
source: BlogSparkBigBang — AI-Era Blog
---

```python
import unittest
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


def square(x):
    return Square()(x)


def numerical_diff(f, x, eps=1e-4):
    x0 = Variable(x.data - eps)
    x1 = Variable(x.data + eps)
    y0 = f(x0)
    y1 = f(x1)
    return (y1.data - y0.data) / (2 * eps)


class SquareTest(unittest.TestCase):
    def test_forward(self):
        x = Variable(np.array(2.0))
        y = square(x)
        expected = np.array(4.0)
        self.assertEqual(y.data, expected)

    def test_backward(self):
        x = Variable(np.array(3.0))
        y = square(x)
        y.backward()
        expected = np.array(6.0)
        self.assertEqual(x.grad, expected)

    def test_gradient_check(self):
        x = Variable(np.random.rand(1))
        y = square(x)
        y.backward()
        num_grad = numerical_diff(square, x)
        flg = np.allclose(x.grad, num_grad)
        self.assertTrue(flg)
```
Test results:
```shell
D:\software\anaconda3\envs\deep-learning-from-scratch-3\python.exe "D:/software/JetBrains/PyCharm 2024.3.2/plugins/python-ce/helpers/pycharm/_jb_pytest_runner.py" --target step10.py::SquareTest 
Testing started at 8:58 ...
Launching pytest with arguments step10.py::SquareTest --no-header --no-summary -q in D:\project\deep-learning-from-scratch-3\steps

============================= test session starts =============================
collecting ... collected 3 items

step10.py::SquareTest::test_backward PASSED                              [ 33%]
step10.py::SquareTest::test_forward PASSED                               [ 66%]
step10.py::SquareTest::test_gradient_check PASSED                        [100%]

============================== 3 passed in 0.02s ==============================

Process finished with exit code 0
```


<!--
  来源: Build Deep Learning Framework:Step10 How to test the framework — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step10/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
