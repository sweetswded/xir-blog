---
title: Rabin-Karp 字符串匹配（用滚动哈希把窗口比对压到 O(1)）
published: 2026-12-30
description: 把长度固定为 m 的滑动窗口看作一个多项式数字，靠去头、左移、补尾的滚动更新把每次比对降到常数时间，再用二次校验兜住哈希碰撞
tags:
  - 算法
  - 字符串
  - 哈希
  - 滑动窗口
  - python
category: 算法
draft: false
---

## 🎯 问题描述

在长文本 `text`（长度 $n$）里找模式串 `pattern`（长度 $m$）第一次出现的位置，这就是 [LeetCode 28. 找出字符串中第一个匹配项的下标](https://leetcode.cn/problems/find-the-index-of-the-first-occurrence-in-a-string/)。

最直觉的做法是把窗口从左往右一格格挪，每次从头到尾逐字符比一遍。遇到 `"aaaaa...ab"` 里找 `"aaaab"` 这种输入，每次都要比到最后一个字符才发现不对，总开销落到 $O(nm)$。

之前写的 KMP 选了条偏“几何”的路：盯着模式串内部的前后缀重叠关系，失配时少回退。Michael O. Rabin 和 Richard M. Karp 在 1987 年换了个思路——**干脆别一个字符一个字符比了，把整段长度为 $m$ 的子串压成一个整数，直接比两个数相不相等。**

如果每次都要重算窗口的整数值，代价还是 $O(m)$，白忙一场。关键在于相邻两个窗口高度重叠，只差最左端丢掉的一个字符和最右端新进来的一个字符。利用这一点做**滚动哈希（Rolling Hash）**，挪动一格窗口只需常数次四则运算。

这个思路不仅能解单模式匹配，换成多模式查词、找重复子串（比如 [LeetCode 187. 重复的 DNA 序列](https://leetcode.cn/problems/repeated-dna-sequences/) 和 [LeetCode 1044. 最长重复子串](https://leetcode.cn/problems/longest-duplicate-substring/)），或者做文件差分工具 `rsync` 的分块校验，都特别顺手。

## ✅ 模板 / 思路解析

### 把字符串当成 $B$ 进制数

选一个基数 $B$ 和一个质数模数 $M$。长度为 $m$ 的字符串 $s[0..m-1]$ 可以写成 $B$ 进制多项式对 $M$ 取模的结果：

$$
H(s) = \left(\sum_{i=0}^{m-1} c_i \cdot B^{m-1-i}\right) \bmod M
$$

拿数字字符串打个比方会更直观。设 `text = "314159"`，`pattern = "415"`，取最熟悉的十进制 $B = 10$，再挑一个偏小的模数 $M = 101$，方便心算验证。

模式串 `"415"` 对应的哈希值是 `415 % 101 = 11`。窗口长度 $m = 3$，最高位权重提前算好：

$$
h = B^{m-1} \bmod M = 10^2 \bmod 101 = 100
$$

### 窗口右滑的滚动更新

现在看窗口从 `"314"` 滑向 `"141"` 时发生了什么。旧值里藏着 `314`，我们想得到 `141`，根本不用重新把 `1`、`4`、`1` 读一遍：

1. **去头**：减去最左字符贡献的最高位，得到 `14`（模运算里是 `win_hash - c_out * h`）。
2. **左移**：整体乘以基数 $B$，得到 `140`。
3. **补尾**：加上新进窗口的最右字符 `c_in`，得到 `141`。
4. **取模**：对 $M$ 取模，把数值牢牢按在 $[0, M-1]$ 里。

写成式子只有一行：

$$
H_{\text{new}} = \big((H_{\text{old}} - c_{\text{out}} \cdot h) \cdot B + c_{\text{in}}\big) \bmod M
$$

![十进制窗口从 314 滑向 141 的去头、左移、补尾与取模步骤](/assets/images/posts/rabin-karp/rolling-hash-slide.png)

*从 `"314"` 挪到 `"141"` 时，旧哈希 `11` 经去头、左移、补尾、取模后得到 `40`，和直接计算 `141 % 101` 的结果完全一致。*

因为 Python 的 `%` 运算符对正模数总返回非负值，哪怕中间 `H_old - c_out * h` 成了负数，取模后依然落在 $[0, M-1]$。换用 C++ 或 Java 的话，减法前得先补一次 `+ M`（或写 `((x % M) + M) % M`），不然负数余数会让你抓狂半天。

### 哈希相等不等于字符串相等

模数 $M$ 再大，值域也有限。两个截然不同的字符串完全可能算出同一个哈希值，圈里常叫**假命中（spurious hit）**。

刚好咱们刚才挑的 `M = 101` 就撞上了这种情况。把 `"314159"` 的四个窗口全扫一遍：

- 窗口 0（`"314"`）：哈希是 `11`，和目标 `"415"` 撞车了！老老实实逐字符核对，发现 `"314" != "415"`，这是假命中，跳过。
- 窗口 1（`"141"`）：哈希是 `40`，不等于 `11`，直接往后滑。
- 窗口 2（`"415"`）：哈希是 `11`，再次核对字符，完全吻合，返回下标 `2`。
- 窗口 3（`"159"`）：哈希是 `58`，真要是找全部匹配位置，就继续往下扫。

![四个滑动窗口在模 101 下的哈希对比及假命中二次校验过程](/assets/images/posts/rabin-karp/hash-collision-check.png)

*下标 `0` 处的 `"314"` 和 `"415"` 对 `101` 同余，必须靠逐字符校验拦住假命中，到下标 `2` 才是真正匹配。*

工程里当然不会拿 `101` 这么小的模数去线上跑。通常把 $M$ 选在 $10^9 + 7$、$10^9 + 9$ 这类大质数，或者用 **双哈希**（同时维护两套不同的 $(B, M)$ 组合），碰撞概率低到几乎忽略不计。但如果题目或业务允许构造对抗数据，单哈希还是老实保留二次核对更稳妥。

还有两个容易踩的坑：

- **空模式串与长度边界**：`pattern == ""` 通常约定返回 `0`；`len(pattern) > len(text)` 或 `text == ""` 直接返回 `-1`。
- **字符编码映射**：用 `ord(ch)` 直接算 ASCII 或 Unicode 码点没问题，基数 $B$ 只要大于字符集规模就行（比如纯小写字母常取 `31` 或 `131`，任意 ASCII/Unicode 可取 `256` 或 `131`）。

### 复杂度与适用边界

预处理模式串和首个窗口花 $O(m)$。后面一共滑动 $n - m$ 次，每次滚动更新是 $O(1)$。只要哈希碰撞够少，期望时间复杂度就是 **$O(n + m)$**，额外空间只占几个整数变量，**$O(1)$**。

![固定模式串长度 100 时，朴素匹配与 Rabin-Karp 理论操作次数随文本长度变化的对比](/assets/images/posts/rabin-karp/complexity-comparison.png)

*按理论操作次数画出来差距挺明显：哈希分散良好时是线性的 $n+m$，但要是运气极差每次都撞哈希、退化去逐字校验，就会贴回朴素匹配的 $O(nm)$ 曲线。*

这里得说句实在话：如果只是单纯在一段文本里找**一个**固定词，现实中标准库大多不会首选 Rabin-Karp——KMP、Boyer-Moore 或 Two-Way 在最坏情况下也有时间保证，不用操心碰撞退化。

Rabin-Karp 真正好用是在这几种场合：

- **同时找很多个等长词**（敏感词粗筛、抄袭片段查重）：把 $k$ 个模式串的哈希放进集合 `set`，扫一遍文本就能同时对比所有模式串，哈希命中后再核对。
- **配合二分查找做最长重复子串**：把“存不存在长度为 $L$ 的重复子串”变成滚动哈希塞进集合查重，复杂度比暴力强出几个数量级。
- **流式数据分块指纹**：不用把整个文件读进内存，边滑动窗口边更新校验和。

### 实例

下面这段 Python 代码用 `rabin_karp` 查找第一次出现的下标，也附带一个 `rabin_karp_all` 返回全部匹配位置。运行后可以直接拿刚才的 `"314159"` 和 `"415"` 验证，顺便观察假命中被拦下的过程。

```python
def rabin_karp(text: str, pattern: str, base: int = 256, mod: int = 1_000_000_007) -> int:
    n, m = len(text), len(pattern)
    if m == 0:
        return 0
    if m > n:
        return -1

    # 预先算好最高位权重 base^(m-1) % mod
    high = pow(base, m - 1, mod)

    pat_hash = 0
    win_hash = 0
    for i in range(m):
        pat_hash = (pat_hash * base + ord(pattern[i])) % mod
        win_hash = (win_hash * base + ord(text[i])) % mod

    for i in range(n - m + 1):
        # 哈希撞上时，必须逐字符核对以排除假命中
        if win_hash == pat_hash and text[i : i + m] == pattern:
            return i

        if i < n - m:
            out_ch = ord(text[i])
            in_ch = ord(text[i + m])
            win_hash = ((win_hash - out_ch * high) * base + in_ch) % mod

    return -1


def rabin_karp_all(text: str, pattern: str, base: int = 256, mod: int = 1_000_000_007) -> list[int]:
    n, m = len(text), len(pattern)
    if m == 0 or m > n:
        return []

    high = pow(base, m - 1, mod)
    pat_hash = 0
    win_hash = 0
    for i in range(m):
        pat_hash = (pat_hash * base + ord(pattern[i])) % mod
        win_hash = (win_hash * base + ord(text[i])) % mod

    hits = []
    for i in range(n - m + 1):
        if win_hash == pat_hash and text[i : i + m] == pattern:
            hits.append(i)
        if i < n - m:
            win_hash = ((win_hash - ord(text[i]) * high) * base + ord(text[i + m])) % mod
    return hits


if __name__ == "__main__":
    # 用较小的 mod=101 重现假命中（ord 偏移下 "314" 与 "415" 均同余 87）
    print(rabin_karp("314159", "415", base=10, mod=101))  # 2
    print(rabin_karp("hello world", "world"))             # 6
    print(rabin_karp("abcdef", "gh"))                     # -1
    print(rabin_karp_all("ababa", "aba"))                 # [0, 2]
```

有一处细节值得顺手提一下：`rabin_karp("314159", "415", base=10, mod=101)` 里我们传的是字符，函数内部用 `ord()` 取 ASCII 码。那为什么 `"314"` 和 `"415"` 还是同余呢？因为 `'0'` 的码点是 `48`，每个位置只差同一个常数偏移：`48 * (100 + 10 + 1) = 48 * 111`，所以 `ord('3')-ord('4') = -1` 这种相对差值完全不变，`"314"` 和 `"415"` 的 `ord` 哈希差值依然是 `101` 的倍数（两者对 `101` 都余 `87`）！把 `text` 换成任意字符，这个性质照样成立，这就是多项式滚动哈希好用又耐看的地方。
