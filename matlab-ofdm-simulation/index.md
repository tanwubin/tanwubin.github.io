---
title: "Matlab OFDM Simulation"
author: "tanwubin"
date: "2025-02-09T20:21:42+08:00"
url: "https://blog.sparkbigbang.com/matlab-ofdm-simulation/"
markdown: "https://blog.sparkbigbang.com/matlab-ofdm-simulation/index.md"
description: "Experimental simulation of OFDM through image transmission in MATLAB"
lang: "zh-cn"
tags: ["OFDM"]
series: ["OFDM", "Simulation"]
reading_minutes: 1
source: BlogSparkBigBang — AI-Era Blog
---

![](../assets/img/ofdm_math.png)
![](../assets/img/ofdm_principle.png)
说明：实际工程中，an和bn一般实分开分别发送的，即实部与虚部是两路独立发送的，如下图展示an的发送：
![](../assets/img/subcarry.png)
根据上图可理解，送入IDFT的输入为复数的实部和虚部，实部和虚部怎么来的呢，就是根据调制方式映射而来。
基本原理：
![](../assets/img/ofdm_basic_principle.png)
整体逻辑：
![](../assets/img/overall_flowchart.png)
![](../assets/img/step1.png)
![](../assets/img/step2.1.png)
![](../assets/img/step2.2.png)
![](../assets/img/step3.png)
![](../assets/img/step4.1.png)
![](../assets/img/step4.2.png)
信道估计LS算法参考：[LS信道估计](https://zhuanlan.zhihu.com/p/378335622?utm_id=0)

仿真结果：
![](../assets/img/ofdm-ls-simulation-result.png)

<!--
  来源: Matlab OFDM Simulation — https://blog.sparkbigbang.com/matlab-ofdm-simulation/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
