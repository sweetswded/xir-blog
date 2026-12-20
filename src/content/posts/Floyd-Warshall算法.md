---
title: Floyd-Warshall 算法（三层循环算清所有点对的最短路径）
published: 2026-12-20
description: Dijkstra 擅长从单个起点出发找最短路，遇到负权边或「任意两点之间最短距离」就会卡壳；Floyd-Warshall 把问题拆成「允许多经过一个中转点」，三层循环就能把整张图的距离表算完，顺便还能抓出负权环。
tags:
  - 算法
  - 图论
  - 动态规划
  - python
category: 算法
draft: false
---

## 🎯 问题描述

之前聊 Dijkstra 最短路时，解决的是「从同一个起点出发，到其余所有点的最短距离」。碰到 [LeetCode 1334. 阈值距离内邻居最少的城市](https://leetcode.cn/problems/find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance/) 这种题，问法就不一样了：给你一张 `n` 个节点（`n <= 100`）的带权无向图，要算出**每一对节点** `(i, j)` 之间的最短距离，再数每个城市在距离阈值 `distanceThreshold` 内能到达几个邻居。

当然，你可以对每个点各跑一遍 Dijkstra，一共跑 `n` 次。但如果图里还混进了**负权边**呢？Dijkstra 的贪心前提直接崩掉，跑一遍都不对。

Floyd-Warshall 换了个角度看这件事：与其盯着某个起点一步步往外扩，不如维护一张 `n × n` 的距离表 `dist`，每次多放开一个节点当作「允许借道的中转站」，问一遍表里的所有点对——绕它走，能不能更近？代码核心只有三层 `for` 循环，短到面试时十秒钟能敲完，但里面的动态规划直觉和几个边界坑很容易写偏。

## ✅ 模板 / 思路解析

### 状态定义与那一句松弛公式

给所有节点编号 `0` 到 `n - 1`。假设我们已经算好了一份距离表：只允许借道 `0 .. k-1` 这些节点时，`i` 到 `j` 的最短距离是 `dist[i][j]`。

现在把 `k` 也加进允许借道的名单里。从 `i` 到 `j` 的新最短路，只有两种可能：

- 根本不经过 `k`，答案还是原来的 `dist[i][j]`；
- 经过 `k` 中转，先从 `i` 走到 `k`，再从 `k` 走到 `j`，两段路加起来是 `dist[i][k] + dist[k][j]`。

![绕行中转点 k 的松弛示意，以及本文贯穿使用的 4 节点有向带权图](/assets/images/posts/floyd-warshall/floyd-relaxation.png)

拿上图右边这张 4 节点有向图来走一遍。初始化 `dist` 时，对角线 `dist[i][i]` 全部填 `0`，有直连边的填边权（遇到重边记得取 `min`），没边的先记成无穷大 `inf`。注意图里有一条权值为 `-1` 的边 `1 → 2`，而唯一的环 `1 → 2 → 1` 总权重是 `-1 + 2 = +1 > 0`，所以没有负权环，最短路是良定义的。

### 跟着示例图走完四轮

很多人第一遍看三层循环会觉得「有点玄学，怎么就能全算对」。盯着 `dist` 矩阵实际推一轮，画面立刻就清楚了：

- **初始状态 / `k = 0`**：节点 `0` 没有任何入边，拿它当中转站谁也沾不到光，矩阵原封不动。
- **`k = 1`**：只有 `0 → 1` 能进到 `1`，再借着负权边 `1 → 2` 出去。于是 `dist[0][2]` 从 `∞` 改写成 `8 + (-1) = 7`。
- **`k = 2`**：节点 `3` 终于能借道 `2` 摸到 `1` 了，`dist[3][1]` 从 `∞` 更新成 `1 + 2 = 3`。
- **`k = 3`**：前面攒下的结果派上了用场。`0` 经过 `3` 不但能用 `2 + 1 = 3` 到达 `2`（比之前绕 `1` 的 `7` 更短），还能直接接上上一轮算好的 `dist[3][1] = 3`，把 `dist[0][1]` 从 `8` 压到 `5`。

![从初始矩阵出发，依次放开 k = 1、2、3 后 dist 矩阵里的距离变化](/assets/images/posts/floyd-warshall/floyd-matrix-evolution.png)

细看 `k = 1` 到 `k = 3` 的蓝色十字：每一轮里，其实都在拿 `k` 所在那一列（`dist[i][k]`）和 `k` 所在那一行（`dist[k][j]`）做组合，尝试刷新其余格子。原地覆盖 `dist` 也不会互相打架——因为只要没有负权环，在 `k` 那一行/列里，`dist[k][k]` 是 `0`，拿 `k` 去松弛它自己所在的行或列本来就不会把值变小。

### 为什么 `k` 必须放在最外层？

这是 Floyd-Warshall 最容易栽的跟头。写习惯了二维数组遍历，手一顺就会写成 `for i ... for j ... for k ...`。

还是看刚才那张图，算 `0 → 1` 的最短路（正确答案是 `5`，走 `0 → 3 → 2 → 1`）。如果你把 `k` 塞到最里面：

![用 0→3→2→1 这条路径对比循环顺序写错和写对时的差别](/assets/images/posts/floyd-warshall/floyd-loop-order.png)

轮到 `i = 0, j = 1` 时，程序确实会试着拿 `k = 3` 来中转。可那会儿外层还没跑到 `i = 3, j = 1`，`dist[3][1]` 还是 `∞`。等后面总算把 `dist[3][1]` 算成 `3` 了，`(i=0, j=1)` 早已经翻篇，不会再回头重算，结果错误地停留在直连边权 `8`。

把 `k` 拎到最外层之后，动态规划的阶段顺序才站得住脚：进到第 `k` 轮之前，任意两点间「只借道 `0 .. k-1`」的最短路都已经定稿。所以 `k = 3` 时，`3 → 2 → 1` 这段子路径肯定早就准备好了，拼上 `0 → 3` 自然得到 `5`。

### 负权边、负权环与边界细节

- **能处理负权边，不能容忍负权环**：只要图里没有总权为负的环，Floyd-Warshall 可以放心跑负权边。怎么顺便判断有没有负权环？跑完三层循环后扫一眼主对角线——如果存在某个 `dist[i][i] < 0`，说明从 `i` 出发绕一圈回到自己还能倒赚距离，负权环实锤了。
- **重边别直接赋值**：建图时用 `dist[u][v] = min(dist[u][v], w)`，避免后面读进来的较长边把短边盖掉。
- **无穷大值与剪枝**：Python 里直接用 `math.inf` 最省心，不用担心整型溢出，判断时顺手加一句 `if dist[i][k] == math.inf: continue`，稀疏图上能省掉不少无效的内层循环。
- **需要还原具体路径怎么办**：多开一张 `nxt[i][j]` 表，记录从 `i` 去往 `j` 的「第一步该迈向哪个节点」。初始化直连边时 `nxt[u][v] = v`；每当 `dist[i][k] + dist[k][j] < dist[i][j]` 成立，除了改距离，同步把 `nxt[i][j]` 改成 `nxt[i][k]` 就行。

### 复杂度与适用场景

- **时间复杂度**：三层循环各跑 `V` 次，稳定在 `O(V³)`。
- **空间复杂度**：维护二维距离表 `dist`，占 `O(V²)`；如果还要还原路径，`nxt` 同样是 `O(V²)`。

算笔账就知道它什么时候合适：`V = 100` 时，`V³ = 10⁶`，Python 几十毫秒就能出结果；`V = 400` 在 C++ 里通常还能扛住；一旦 `V` 到了 `1000` 以上，哪怕用 C++ 也很悬，这时候就该换成对每个起点跑堆优化 Dijkstra（无负权边，稠密图外几乎总比 Floyd 快）或者先跑 Bellman-Ford/SPFA 做预处理。

| 算法 | 求解范围 | 负权边 | 负权环检测 | 时间复杂度 |
| --- | --- | --- | --- | --- |
| Dijkstra（最小堆） | 单源 | 不支持 | 不支持 | `O((V + E) log V)` |
| Bellman-Ford | 单源 | 支持 | 支持 | `O(VE)` |
| Floyd-Warshall | 全源（任意两点） | 支持 | 支持 | `O(V³)` |

### 实例

下面给出带路径还原与负权环检测的完整 Python 实现，并跑一遍前文的 4 节点有向图验证每一步结果：

```python
import math


def floyd_warshall(n: int, edges: list[tuple[int, int, int]]):
    dist = [[math.inf] * n for _ in range(n)]
    nxt = [[-1] * n for _ in range(n)]

    for i in range(n):
        dist[i][i] = 0
        nxt[i][i] = i

    # 处理可能存在的重边，保留权值更小的那条
    for u, v, w in edges:
        if w < dist[u][v]:
            dist[u][v] = w
            nxt[u][v] = v

    # k 必须在最外层：逐步允许更多节点作为中转
    for k in range(n):
        for i in range(n):
            if dist[i][k] == math.inf:
                continue
            for j in range(n):
                if dist[k][j] == math.inf:
                    continue
                cand = dist[i][k] + dist[k][j]
                if cand < dist[i][j]:
                    dist[i][j] = cand
                    nxt[i][j] = nxt[i][k]

    has_negative_cycle = any(dist[i][i] < 0 for i in range(n))
    return dist, nxt, has_negative_cycle


def build_path(nxt: list[list[int]], u: int, v: int) -> list[int]:
    if nxt[u][v] == -1:
        return []
    path = [u]
    while u != v:
        u = nxt[u][v]
        path.append(u)
    return path


if __name__ == "__main__":
    edges = [(0, 3, 2), (3, 2, 1), (2, 1, 2), (0, 1, 8), (1, 2, -1)]
    dist, nxt, neg_cycle = floyd_warshall(4, edges)

    print("是否存在负权环:", neg_cycle)
    print("dist[0]:", dist[0])
    print("0 -> 1 最短路径:", build_path(nxt, 0, 1))
    print("0 -> 2 最短路径:", build_path(nxt, 0, 2))
```

运行输出：

```text
是否存在负权环: False
dist[0]: [0, 5, 3, 2]
0 -> 1 最短路径: [0, 3, 2, 1]
0 -> 2 最短路径: [0, 3, 2]
```

再顺手贴一下 [LeetCode 1334. 阈值距离内邻居最少的城市](https://leetcode.cn/problems/find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance/) 的题解。无向图记得双向赋边权，统计时跳过 `i == j` 自己；题目要求并列最少时返回编号**更大**的那个城市，所以更新条件写 `<=`：

```python
import math


def find_the_city(n: int, edges: list[list[int]], distance_threshold: int) -> int:
    dist = [[math.inf] * n for _ in range(n)]
    for i in range(n):
        dist[i][i] = 0
    for u, v, w in edges:
        if w < dist[u][v]:
            dist[u][v] = dist[v][u] = w

    for k in range(n):
        for i in range(n):
            if dist[i][k] == math.inf:
                continue
            for j in range(n):
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] = dist[i][k] + dist[k][j]

    ans, best = -1, n + 1
    for i in range(n):
        cnt = sum(1 for j in range(n) if j != i and dist[i][j] <= distance_threshold)
        if cnt <= best:
            best, ans = cnt, i
    return ans
```

代码就这么短。遇到节点数不大、要算全源最短路，或者只想用几行代码验证一下图的连通性与负权环，Floyd-Warshall 基本是绕不开的工具。
