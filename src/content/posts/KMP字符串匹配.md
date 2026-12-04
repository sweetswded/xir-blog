---
title: KMP 字符串匹配（用最长公共前后缀省掉无效回溯）
published: 2026-12-04
description: 借用前缀函数（next 数组）记录模式串自身的重复结构，在主串指针不回退的前提下在线性时间内完成子串查找
tags:
  - 算法
  - 字符串
  - python
category: 算法
draft: false
---

## 🎯 问题描述

在编辑器里按 `Ctrl + F` 搜一段关键字，或者在日志流里定位某条报错信息，背后做的都是同一件事：给你一段长文本 `text`（主串）和一段待查找的 `pattern`（模式串），找出 `pattern` 在 `text` 里第一次出现的位置；找不到就返回 `-1`。对应到力扣上，就是 [LeetCode 28. 找出字符串中第一个匹配项的下标](https://leetcode.cn/problems/find-the-index-of-the-first-occurrence-in-a-string/)。

最直接的写法是两层循环暴力比对：主串从下标 `0` 开始，逐个字符去碰模式串，一旦碰上不相等的字符，主串指针退回本轮起点的下一位，模式串归零重来。

平时短字符串这样写完全够用，可一旦遇上重复度高的文本就容易卡死。比如主串是 `aaaaaaaaab`，模式串是 `aaab`，每一轮都要先老老实实比完三个 `a`，到第四位才发现 `a != b`，然后主串指针退回去，把刚刚确认过的 `a` 又重读一遍。设主串长为 `n`、模式串长为 `m`，最坏情况下要做 `O(n * m)` 次比较。

**KMP 算法（Knuth-Morris-Pratt）** 解决的正是这个浪费：既然前面那几个字符刚刚已经比对成功了，没必要把主串指针往回拨，利用已经匹配上的那段信息，直接把模式串滑到下一个**有可能成功**的位置继续比。

## ✅ 模板 / 思路解析

理解 KMP 只要盯住一个场景。

假设主串 `T = "abababc"`，模式串 `P = "ababc"`。从头开始比，前 4 个字符 `"abab"` 全都对上了，到了 `i = 4, j = 4` 时，`T[4] = 'a'` 和 `P[4] = 'c'` 撞上了失配。

换作暴力法，这时要把 `i` 退回 `1`，从头核对。可稍微看一眼刚刚匹配过的 `"abab"` 就会发现：它的前两个字符是 `"ab"`，后两个字符也是 `"ab"`。既然 `T[2..3]` 已经确定等于 `P[2..3]`，而 `P[2..3]` 又等于 `P[0..1]`，那 `T[2..3]` 肯定直接就能和 `P[0..1]` 对上。

所以我们根本不用动 `i`，只需把 `P` 往右滑两位，让 `P[0..1]` 对准 `T[2..3]`，下一步直接拿 `T[4]` 去比 `P[2]` 就行。

![在 i=4、j=4 失配后，主串指针停在原地，模式串借已匹配的 "ab" 直接右移到对应位置](/assets/images/posts/kmp-string-matching/kmp-mismatch-jump.png)

决定 `j` 该跳去哪里的，就是 KMP 里最核心的预处理表——**前缀函数**，通常叫 `lps`（Longest Proper Prefix which is also Suffix，最长相等真前后缀长度），很多教材也直接叫它 `next` 数组。

对于模式串 `P` 的每一个前缀子串 `P[0..i]`，`lps[i]` 记的是：在不包含子串本身的前提下，它的前缀和后缀最多能重合多少个字符。

- `"a"` 没有真前后缀，`lps[0] = 0`；
- `"aba"` 的真前缀 `"a"` 和真后缀 `"a"` 相等，`lps[2] = 1`；
- `"abab"` 最长相等真前后缀是 `"ab"`，`lps[3] = 2`。

一旦有了 `lps` 表，在主串 `i`、模式串 `j` 处失配时，说明 `P[0..j-1]` 刚刚匹配成功，直接令 `j = lps[j - 1]`，就相当于把模式串滑到最靠左的合法对齐位置。如果滑完之后 `T[i]` 和新的 `P[j]` 还是不等，就继续按同一条规则往回跳 `j = lps[j - 1]`，直到相等或者 `j` 归零。

真正让初学者发懵的往往不是匹配过程，而是 **`lps` 表自己怎么算**。其实建表用的是同一套逻辑——拿模式串自己去匹配自己。

维护两个指针：`i` 从 `1` 往后扫，表示当前要填的格子；`j` 表示前一个位置已经攒下的相等前后缀长度（也就是 `lps[i - 1]`）。

- 如果 `P[i] == P[j]`，说明上一轮的相等前后缀往右扩了一位，直接 `j += 1`，填上 `lps[i] = j`；
- 如果 `P[i] != P[j]`，别急着把 `j` 一把清零。前面那段长为 `j` 的子串 `P[0..j-1]` 内部可能还藏着更短的相等前后缀，长度正好是 `lps[j - 1]`。不断执行 `j = lps[j - 1]` 缩小候选长度，直到 `P[i] == P[j]` 或 `j == 0` 为止。

拿 `P = "ababaca"` 走一遍，特别是 `i = 5` 遇上 `'c'` 时的连续回退，看图会比文字更直观：

![以 "ababaca" 为例逐步填出 lps 表，重点看 i=5 遇上 'c' 时 j 从 3 退到 1 再退到 0 的过程](/assets/images/posts/kmp-string-matching/kmp-lps-table.png)

写代码时有几个边界别漏掉：

- **空模式串**：按 Python `str.find("")` 以及 LeetCode 28 的约定，模式串为空时直接返回 `0`，避免后面 `lps[0]` 越界。
- **`next` 数组的两种写法**：有的书会把 `next` 整体右移一位并在开头补 `-1`，写出来是另一种跳转下标。这里直接用不偏移的 `lps` 定义——`lps[i]` 就是 `P[0..i]` 的最长相等真前后缀长度，建表和匹配两段代码长得几乎一模一样，不容易写混。
- **查找所有出现位置**：如果题目不只要第一次出现，而是要找出全部匹配起点，当 `j == m` 时记下起点 `i - m + 1`，不要直接 `break`，而是让 `j = lps[j - 1]` 继续往后扫，这样像在 `"aaaa"` 里找 `"aa"` 这种重叠匹配也能一个不漏地找出来。

时间复杂度为什么是线性的？看着代码里 `for` 套了一个 `while`，容易误以为会退化成平方级。但算一笔摊还账就清楚了：`j` 每次进 `if` 最多只加 `1`，而每执行一次 `while` 循环体里的 `j = lps[j - 1]`，`j` 至少减少 `1` 且永远不会小于 `0`。整个过程中 `j` 加了多少次，最多也就只能减多少次。建表阶段 `i` 走 `m` 步，匹配阶段 `i` 走 `n` 步，主串指针全程单调递增、一步不退，总时间复杂度稳在 `O(n + m)`，额外空间只需要存一个 `lps` 数组，是 `O(m)`。

### 实例

下面给出不偏移 `lps` 版本的完整 Python 实现，包含构建前缀函数、找首次出现位置（对应 LeetCode 28）以及找全部出现位置（支持重叠匹配）：

```python
def build_lps(pattern: str) -> list[int]:
    """计算模式串的前缀函数 lps（最长相等真前后缀长度）。"""
    m = len(pattern)
    lps = [0] * m
    j = 0

    for i in range(1, m):
        while j > 0 and pattern[i] != pattern[j]:
            j = lps[j - 1]
        if pattern[i] == pattern[j]:
            j += 1
            lps[i] = j

    return lps


def kmp_find_first(text: str, pattern: str) -> int:
    """返回 pattern 在 text 中首次出现的下标，不存在返回 -1。"""
    if not pattern:
        return 0

    lps = build_lps(pattern)
    j = 0

    for i, ch in enumerate(text):
        while j > 0 and ch != pattern[j]:
            j = lps[j - 1]
        if ch == pattern[j]:
            j += 1
            if j == len(pattern):
                return i - len(pattern) + 1

    return -1


def kmp_find_all(text: str, pattern: str) -> list[int]:
    """返回 pattern 在 text 中所有出现的起始下标（包含重叠情况）。"""
    if not pattern:
        return list(range(len(text) + 1))

    lps = build_lps(pattern)
    res: list[int] = []
    j = 0

    for i, ch in enumerate(text):
        while j > 0 and ch != pattern[j]:
            j = lps[j - 1]
        if ch == pattern[j]:
            j += 1
            if j == len(pattern):
                res.append(i - len(pattern) + 1)
                j = lps[j - 1]

    return res


if __name__ == "__main__":
    print(build_lps("ababaca"))                  # 输出: [0, 0, 1, 2, 3, 0, 1]
    print(kmp_find_first("abababc", "ababc"))    # 输出: 2
    print(kmp_find_first("leetcode", "leeto"))   # 输出: -1
    print(kmp_find_all("aaaaa", "aa"))           # 输出: [0, 1, 2, 3]
```

跑一遍上面的示例：`"ababaca"` 的 `lps` 结果是 `[0, 0, 1, 2, 3, 0, 1]`，正好对上前面手推的表；在 `"abababc"` 里查 `"ababc"` 时，`i = 4` 触发一次跳转后直接命中下标 `2`。至于在 `"aaaaa"` 里找 `"aa"`，每凑齐两位就顺手按 `j = lps[1] = 1` 退一格，`[0, 1, 2, 3]` 四个重叠起点都能完整找出来。
