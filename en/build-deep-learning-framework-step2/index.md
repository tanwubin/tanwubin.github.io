---
title: "Build Deep Learning Framework:Step2 Function"
author: "tanwubin"
date: "2025-02-10T19:16:52+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step2/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step2/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step2"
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

    def forward(self, in_data):
        raise NotImplementedError()

class Square(Function):
    def forward(self, x):
        return x ** 2

x = Variable(np.array(10))
f = Square()
y = f(x)
print(type(y))
print(y.data)
```
result:
```shell
$ python step02.py 
<class '__main__.Variable'>
100
```

> *Explanation: The \__call\__ method in Python is a special method that allows objects to be called like functions. When you create an object and call it with parentheses (), Python automatically calls the \__call\__ method of that object.*


<!--
  来源: Build Deep Learning Framework:Step2 Function — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step2/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
