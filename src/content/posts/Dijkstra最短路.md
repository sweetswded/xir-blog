---
title: Dijkstra 最短路（用贪心与最小堆找带权图最短路径）
published: 2026-12-03
description: 用最小堆维护待扩展节点并持续松弛邻居距离，在非负权有向图中以 O((V + E) log V) 时间求出单源最短路径
tags:
  - 算法
  - 图论
  - 堆
  - python
category: 算法
draft: false
---

## 🎯 问题描述

打开地图软件查通勤路线，路口是节点，两路口之间的通行时间是边上的权重，软件要在几毫秒内算出从家到公司耗时最短的那条路。网络里的 OSPF 路由协议干的也是类似的事——给数据包挑一条跳数或延迟最低的转发路径。

放到算法题里，最经典的入口是 [LeetCode 743. 网络延迟时间](https://leetcode.cn/problems/network-delay-time/)：有 `n` 个网络节点，给你一组带权有向边 `[u, v, w]`，表示信号从 `u` 传到 `v` 需要耗时 `w`（`w >= 0`）。现在从起点 `k` 发出信号，问最少过多久，所有节点都能收到；如果有的节点压根收不到，返回 `-1`。

如果每条边耗时都一样，直接套普通 BFS 一层层往外扩散就能拿到最短路。可一旦边权有大有小，步数少不再等于耗时短——走一步花 `10` 分钟，明显不如绕两步各花 `2` 分钟快。这时候就需要 **Dijkstra 算法**，按“当前累计代价”而不是“经过几条边”来决定先展开谁。

## ✅ 模板 / 思路解析

Dijkstra 的核心可以拆成两个动作：**贪心选最近**和**松弛（relax）**。

我们维护一张距离表 `dist`，记录从起点出发到达每个节点目前已知的最短距离：起点初始化为 `0`，其余全部初始化为无穷大 `inf`。再准备一个最小堆 `heap`，里面放 `(当前距离, 节点)`，一开始只塞进 `(0, start)`。

接下来不断重复同一件事：

1. 从最小堆弹出距离最小的 `(d, u)`。只要边权都非负，此时 `u` 的最短距离就已经确定，后面不可能再绕出更短的路。
2. 遍历 `u` 的每一条出边 `u -> v`（权值为 `w`）。如果借道 `u` 过去更划算，也就是 `d + w < dist[v]`，就把 `dist[v]` 改成 `d + w`，并把 `(dist[v], v)` 压进堆里。这个“尝试用更短路径更新邻居距离”的动作，就叫**松弛**。

![Dijkstra 算法通过最小堆弹出当前最短节点，并尝试用新路径松弛邻居距离](/assets/images/posts/dijkstra/dijkstra-relax-steps.png)

拿上图的小图走一遍：从 `0` 出发，`dist[1]` 先被更新成 `4`，`dist[2]` 被更新成 `1`。下一轮最小堆会优先弹出更近的 `2`（距离 `1`），顺着边 `2 -> 1`（权值 `2`）一算，`1 + 2 = 3 < 4`，于是 `dist[1]` 被松弛成 `3`。这一步刚好体现了它和 BFS 的分水岭——`1` 虽然和 `0` 直接相连，但绕道 `2` 反而更近。

注意看刚刚那一步：`dist[1]` 从 `4` 被改成 `3` 时，Python 的 `heapq` 没法直接去堆里修改旧的 `(4, 1)`。最省事的做法是把新的 `(3, 1)` 再塞一份进去，等 `(3, 1)` 先出队处理完，旧的 `(4, 1)` 迟早还会浮到堆顶。所以在弹出 `(d, u)` 后，第一行就得写 `if d > dist[u]: continue`，把已经过时的条目顺手扔掉。漏掉这句的话，同一个节点会被反复展开，数据稍大就会超时。

除了堆里的旧记录，Dijkstra 还有一条硬限制：**不能用在含负权边的图上**。它敢在节点出堆那一刻拍板定死 `dist[u]`，靠的是一个前提——堆里剩下的节点距离都不小于 `d`，从它们出发再往后走，只要边权非负，总代价只会越走越高，绝不可能反超 `d`。图里一旦混进负权边，这个前提立刻失效。

![非负权图中堆顶距离一经弹出即可锁死，遇到负权边时绕路可能更短导致贪心失效](/assets/images/posts/dijkstra/dijkstra-negative-edge.png)

像右图那样，`0 -> 1` 权重是 `2`，`0 -> 2` 权重是 `5`，可 `2 -> 1` 藏着一条 `-4` 的负权边。堆顶先把 `(2, 1)` 弹出来并认定 `dist[1] = 2` 已经最优；等后面轮到 `2` 时，才发现 `5 + (-4) = 1` 更短。带 `visited` 标记的标准写法不会回头改 `1`，直接给出错误答案；就算不加 `visited` 允许重复入堆，最坏时间复杂度也会退化到指数级，碰上负权环更是直接死循环。所以图里只要可能出现负权边，就换 Bellman-Ford 或 SPFA，别硬套 Dijkstra。

复杂度看图的稀疏程度。用最小堆实现时，每条边最多触发一次成功松弛并入堆，堆操作总共执行 `O(E)` 次，单次代价 `O(log E)`（简单图中等价于 `O(log V)`），整体时间复杂度 `O((V + E) log V)`；邻接表、`dist` 和堆合起来的空间是 `O(V + E)`。如果碰上边极多的稠密图（`E` 接近 `V²`），干脆别用堆，每轮直接线性扫一遍 `dist` 挑最小节点，时间反而能稳在 `O(V²)`。

### 实例

下面是一份通用的堆优化 Dijkstra 模板，顺带给出 [LeetCode 743. 网络延迟时间](https://leetcode.cn/problems/network-delay-time/) 的写法：

```python
import heapq
from math import inf


def dijkstra(n: int, edges: list[tuple[int, int, int]], start: int) -> list[float]:
    """计算 0..n-1 有向非负权图中，从 start 到各点的最短距离。"""
    graph: list[list[tuple[int, int]]] = [[] for _ in range(n)]
    for u, v, w in edges:
        graph[u].append((v, w))

    dist = [inf] * n
    dist[start] = 0
    heap: list[tuple[float, int]] = [(0, start)]

    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue  # 跳过被更短路径淘汰的旧记录
        for v, w in graph[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                heapq.heappush(heap, (nd, v))

    return dist


# LeetCode 743. 网络延迟时间（节点编号为 1..n）
def network_delay_time(times: list[list[int]], n: int, k: int) -> int:
    edges = [(u - 1, v - 1, w) for u, v, w in times]
    dist = dijkstra(n, edges, k - 1)
    ans = max(dist)
    return -1 if ans == inf else int(ans)


if __name__ == "__main__":
    # 对应正文中第一张示意图
    sample_edges = [(0, 1, 4), (0, 2, 1), (2, 1, 2), (1, 3, 1), (2, 3, 5)]
    print("到各点最短距离:", dijkstra(4, sample_edges, 0))
    # 输出: [0, 3, 1, 4]

    # LeetCode 743 示例 1
    print("网络延迟时间:", network_delay_time([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2))
    # 输出: 2
```

跑一遍上面的示例就能直观看到：`0` 到 `3` 虽然有 `0 -> 2 -> 3`（耗时 `6`）和 `0 -> 1 -> 3`（直接走 `0 -> 1` 耗时 `5`），但最终算出的是 `0 -> 2 -> 1 -> 3`，总耗时 `4`，每一步都靠松弛把更优的中间结果接力传了下去。
