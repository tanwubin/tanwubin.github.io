---
title: "Math Typesetting"
author: "tanwubin"
date: "2025-01-28T23:18:30+08:00"
url: "https://blog.sparkbigbang.com/en/math-typesetting/"
markdown: "https://blog.sparkbigbang.com/en/math-typesetting/index.md"
description: "A brief guide to write mathematical notation."
lang: "en"
tags: ["KaTex", "markdown"]
reading_minutes: 1
source: BlogSparkBigBang — AI-Era Blog
---


Mathematical notation in a Hugo project can be enabled by using third party JavaScript libraries like [KaTeX](https://katex.org) the one that Minima uses. Here's what you can do in the configuration file to enable it.

```
math:
  enable: false
  provider: katex
```

## Examples

The following are some examples of mathematical notations with KaTeX that are pretty much like LaTeX's.

### Block

```
\varphi = 1+\frac{1}{1+\frac{1}{1+\frac{1} {1+\cdots}}} 
```

wiil be rendered as:

$$
\varphi = 1+\frac{1}{1+\frac{1}{1+\frac{1} {1+\cdots}}} 
$$

### Inline

```
Pythagorean theorem can be written as $a^2+b^2=c^2$ where *a*, *b* and *c* are the length of legs of a triangle.
```

will be rendered as:

Pythagorean theorem can be written as $a^2+b^2=c^2$ where *a*, *b* and *c* are the length of legs of a triangle.

<!--
  来源: Math Typesetting — https://blog.sparkbigbang.com/en/math-typesetting/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
