---
title: "Build Deep Learning Framework:Step1 Variable"
author: "tanwubin"
date: "2025-02-09T17:03:45+08:00"
url: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step1/"
markdown: "https://blog.sparkbigbang.com/en/build-deep-learning-framework-step1/index.md"
description: "How to Build Deep Learning Framework Step By Step Using 60 steps:Step1"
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

data = np.array(1.0)
x = Variable(data)
print(x.data)

x.data = np.array(2.0)
print(x.data)
```

The Class Variable likes a box to store the data, while the data is not only a number or called scalar,it can be a vector or an array also.


<!--
  来源: Build Deep Learning Framework:Step1 Variable — https://blog.sparkbigbang.com/en/build-deep-learning-framework-step1/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
