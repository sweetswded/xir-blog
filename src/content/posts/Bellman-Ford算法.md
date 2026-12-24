---
title: Bellman-Ford 算法（用多轮松弛拿下负权边与负权环）
published: 2026-12-24
description: 放弃贪心拍板，直接把所有边多扫几轮：Bellman-Ford 不仅能在带负权边的图里算出单源最短路，还能揪出越走越短的负权环，顺手搞定限制中转次数的航班题。
tags:
  - 算法
  - 图论
  - 最短路径
  - python
category: 算法
draft: false
---

## 🎯 问题描述

之前聊 [Dijkstra 最短路](/posts/dijkstra最短路/) 时留过一条硬杠杠：图里一旦混进负权边，贪心策略就会翻车。它之所以敢在堆顶弹出节点那一刻就把距离锁死，全靠「后续再怎么绕，总代价也只会往上加」这个前提。遇到返利、折扣、能量回收这类带负权重的边，前提当场失效。

比负权边更棘手的是**负权环**——绕着某个圈走一趟，总代价竟然是负数。外汇套汇里「人民币换美元、美元换欧元、欧元换回人民币，钱还变多了」就是现实里的负权环（对汇率取负对数，乘积大于 1 就变成和小于 0）。这种图上根本不存在「最短路」，因为只要愿意无限转圈，距离就能一路跌向负无穷。

经典题里，最对口的两道是：

- [LeetCode 787. K 站中转内最便宜的航班](https://leetcode.cn/problems/cheapest-flights-within-k-stops/)：给出一堆航班价格 `[u, v, price]`，求从 `src` 到 `dst` 最多中转 `k` 次（即最多飞 `k + 1` 条边）的最低票价。
- [LeetCode 743. 网络延迟时间](https://leetcode.cn/problems/network-delay-time/)：单源最短路的入门题，虽然边权非负，直接拿 Bellman-Ford 跑一遍同样能过。

顺便把三种常见最短路算法放在一起定位一下：无负权边求单源最短路，Dijkstra 更快；需要求任意两点间的最短距离且点数不多，交给 [Floyd-Warshall](/posts/floyd-warshall算法/)；既要单源最短路，又绕不开负权边、负环检测或「最多经过 k 条边」的约束，就该请出 **Bellman-Ford**。

## ✅ 模板 / 思路解析

### 不急着锁死谁，把所有边反复松弛 V - 1 轮

Bellman-Ford 的路子特别朴实：既然贪心会误判，那干脆谁都不急着定死。维护一个距离数组 `dist`，起点设为 `0`，其余节点全部初始化为 `inf`，然后把图里的**每一条边** `u → v`（权重 `w`）老老实实检查一遍：只要 `dist[u]` 已经可达，并且 `dist[u] + w < dist[v]`，就把 `dist[v]` 更新成更小的值。

这一整遍扫描算一轮。问题是：最多要扫几轮？

答案是 **`V - 1` 轮**（`V` 是节点数）。道理很好想：只要图里没有负权环，任何一条真正的最短简单路径都不会重复经过同一个节点。`V` 个节点连成一条不打结的链，最多只有 `V - 1` 条边。而每一轮完整扫过所有边，至少会把最短路径上靠前的新一条边松弛到位——哪怕边表顺序被刻意倒着摆，第 `1` 轮定下第 `1` 条边，第 `2` 轮定下第 `2` 条边，撑到第 `V - 1` 轮也全部收敛了。

看一个 5 节点的小图，边表刻意逆着最短路排成 `(3→4, 2)、(1→3, 3)、(2→1, -3)、(2→4, 9)、(0→1, 4)、(0→2, 5)`：

![5 节点带负权有向图上，Bellman-Ford 逆序扫描边表 4 轮后 dist 收敛到 [0, 2, 5, 5, 7]，第 5 轮无更新](/assets/images/posts/bellman-ford/relaxation-rounds.png)

如果拿 Dijkstra 跑这张图，`0` 会先把 `1`（距离 `4`）弹出并锁死，直接漏掉绕道 `2` 再走负权边 `2 → 1 (-3)` 的更近路线。Bellman-Ford 不锁节点，第 `2` 轮把 `dist[1]` 从 `4` 压到 `2`，随后第 `3` 轮把 `dist[3]` 从 `7` 压到 `5`，第 `4` 轮把 `dist[4]` 从 `9` 压到 `7`。整条 `0 → 2 → 1 → 3 → 4` 正好 4 条边，第 4 轮刚好落稳，第 5 轮扫一遍纹丝不动。

实际写代码时记得加一个 `updated` 布尔标记：某张图要是第 `2` 轮就已经没有任何边能松弛了，直接 `break`，不用傻傻空转完 `V - 1` 轮。

### 多扫第 V 轮，负权环自己会露馅

既然无负环图跑完 `V - 1` 轮就一定收敛，那反过来想：如果**第 `V` 轮**再扫一遍边表，还有某条边能把 `dist[v]` 继续改小，说明什么？

说明存在一条至少经过 `V` 条边、且还在不断变短的路径。抽屉原理摆在这儿：`V` 个节点走满 `V` 条边，必然踩到了重复节点，中间多绕的那个圈总权一定是负数。

![带负权环 1→2→3→1（总权 -3）的 4 节点图，跑完 V-1=3 轮后第 4 轮所有环上节点距离继续下降 3](/assets/images/posts/bellman-ford/negative-cycle-check.png)

上图里环 `1 → 2 → 3 → 1` 的权值和是 `3 + (-7) + 1 = -3`。每多扫一轮，环上三个节点的距离就齐刷刷再掉 `3`。跑到第 `4` 轮依然满足 `dist[u] + w < dist[v]`，直接就能判定存在可达的负权环。

一个小提醒：只从 `start` 出发、带 `dist[u] != inf` 判断的写法，只能抓出「从 `start` 能够到达的」负权环。如果题目问的是「整张不连通的图里有没有任意负权环」，把所有 `dist[i]` 都初始化成 `0` 再跑 `V` 轮就行——等价于加了一个零权虚拟源点连向所有节点。

### 限制最多 k 站中转时，别原地改 dist

回到 [LeetCode 787. K 站中转内最便宜的航班](https://leetcode.cn/problems/cheapest-flights-within-k-stops/)。题目允许最多中转 `k` 次，翻译成图论语言就是「从 `src` 到 `dst` 最多走 `k + 1` 条边」，正好把外层循环次数改成 `k + 1`。

可这里藏着一个高频翻车点：**不能像标准模板那样原地修改 `dist`**。

标准 Bellman-Ford 原地更新时，假如边表刚好按 `(0→1, 100)、(1→2, 100)、(2→3, 100)` 排好序，同一轮里刚改完 `dist[1]`，下一条边立马拿这个新值去改 `dist[2]`，再顺手改完 `dist[3]`。一轮下来连跳 3 条边，原本不限边数无所谓（反而收敛更快），可一旦题目卡死了中转次数，答案立刻就串台了。

![LeetCode 787 示例中，原地更新在第 1 轮就串行连跳 3 条边得出错误答案 300，而拷贝 prev = dist[:] 严格每轮只多走 1 条边得出正确答案 500](/assets/images/posts/bellman-ford/k-stops-copy.png)

解决办法只要多加一行：`prev = dist[:]`。每轮开始先拍一张上一轮结果的快照，松弛判断统一读 `prev[u]`，写入 `dist[v]`，这样跑完第 `t` 轮就严格只考虑了「最多 `t` 条边」的路线。而且这种做法哪怕图里带负权边也照样稳。

### 复杂度与取舍

- **时间复杂度**：外层最多 `V - 1` 轮（查负环多 1 轮），内层遍历全部 `E` 条边，合计 `O(VE)`。稠密图里 `E` 接近 `V²`，最坏会飙到 `O(V³)`，所以点数上千、边又多时别硬上 Bellman-Ford。
- **空间复杂度**：只存边表（输入自带）和长度为 `V` 的 `dist` 数组，额外空间 `O(V)`。哪怕需要快照数组 `prev`，也还是 `O(V)`。
- **顺带一提 SPFA**：竞赛圈里常见的 SPFA（队列优化的 Bellman-Ford）就是把「每轮全扫所有边」改成「只有距离刚变小的节点，才入队去松弛它的出边」。随机图上跑得飞快，但构造特定网格图或菊花图照样能把它卡回最坏 `O(VE)`，所以面试和常规工程里，写清普通 Bellman-Ford 通常更稳妥。
- **两个顺手检查**：写 `dist[u] != inf and dist[u] + w < dist[v]` 时别省掉前半句（虽然 Python 里 `inf + (-3)` 还是 `inf` 不会溢出，但在 C++ 里 `INT_MAX + w` 会直接溢出）；另外带负权环的图里别指望 `dist` 给出有意义的距离，一旦第 `V` 轮检出负环就该直接报错或返回标志位。

### 实例

下面把三份常用代码放到一起：标准 Bellman-Ford（带提前退出和负环检测）、全图负环检测，以及带 `prev` 快照的 LeetCode 787 解法。

```python
from math import inf


def bellman_ford(
    n: int, edges: list[tuple[int, int, int]], start: int
) -> tuple[list[float], bool]:
    """
    单源最短路（支持负权边）。
    返回 (dist, has_negative_cycle)，其中 has_negative_cycle 仅针对从 start 可达的负环。
    """
    dist: list[float] = [inf] * n
    dist[start] = 0

    for _ in range(n - 1):
        updated = False
        for u, v, w in edges:
            if dist[u] != inf and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                updated = True
        if not updated:
            break

    # 第 n 轮仍能松弛，说明存在从 start 可达的负权环
    for u, v, w in edges:
        if dist[u] != inf and dist[u] + w < dist[v]:
            return dist, True
    return dist, False


def has_any_negative_cycle(n: int, edges: list[tuple[int, int, int]]) -> bool:
    """判断整张图（允许不连通）是否存在任意负权环：所有 dist 初值置 0。"""
    dist = [0] * n
    for r in range(n):
        updated = False
        for u, v, w in edges:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                updated = True
        if not updated:
            return False
        if r == n - 1:
            return True
    return False


def find_cheapest_price(
    n: int, flights: list[tuple[int, int, int]], src: int, dst: int, k: int
) -> int:
    """LeetCode 787：最多 k 次中转（最多 k + 1 条边），必须用快照 prev 防止同轮串联。"""
    dist: list[float] = [inf] * n
    dist[src] = 0

    for _ in range(k + 1):
        prev = dist[:]
        updated = False
        for u, v, price in flights:
            if prev[u] != inf and prev[u] + price < dist[v]:
                dist[v] = prev[u] + price
                updated = True
        if not updated:
            break

    return -1 if dist[dst] == inf else int(dist[dst])


if __name__ == "__main__":
    # 1. 文中的 5 节点带负权图（无负环）
    edges_no_neg_cycle = [
        (3, 4, 2),
        (1, 3, 3),
        (2, 1, -3),
        (2, 4, 9),
        (0, 1, 4),
        (0, 2, 5),
    ]
    dist, has_cycle = bellman_ford(5, edges_no_neg_cycle, start=0)
    print(f"dist: {dist}, neg_cycle: {has_cycle}")
    assert dist == [0, 2, 5, 5, 7] and not has_cycle

    # 2. 文中的 4 节点负权环图（1 -> 2 -> 3 -> 1，总权 -3）
    edges_with_cycle = [(0, 1, 2), (1, 2, 3), (2, 3, -7), (3, 1, 1)]
    _, has_cycle = bellman_ford(4, edges_with_cycle, start=0)
    print(f"reachable neg_cycle: {has_cycle}")
    assert has_cycle

    # 3. 与起点 0 不连通的孤立负权环（2 -> 3 -> 2，总权 -1）
    disconnected_cycle = [(0, 1, 5), (2, 3, 1), (3, 2, -2)]
    _, from_zero = bellman_ford(4, disconnected_cycle, start=0)
    any_cycle = has_any_negative_cycle(4, disconnected_cycle)
    print(f"disconnected -> from_zero: {from_zero}, any_cycle: {any_cycle}")
    assert not from_zero and any_cycle

    # 4. LeetCode 787 最多中转 k 次
    flights = [(0, 1, 100), (1, 2, 100), (2, 3, 100), (0, 3, 500)]
    p1 = find_cheapest_price(4, flights, src=0, dst=3, k=1)
    p2 = find_cheapest_price(4, flights, src=0, dst=3, k=2)
    print(f"k=1 cheapest: {p1}, k=2 cheapest: {p2}")
    assert p1 == 500 and p2 == 300
```

运行输出：

```text
dist: [0, 2, 5, 5, 7], neg_cycle: False
reachable neg_cycle: True
disconnected -> from_zero: False, any_cycle: True
k=1 cheapest: 500, k=2 cheapest: 300
```

`bellman_ford` 和 `find_cheapest_price` 虽然只有 `prev = dist[:]` 那一处差异，背后对应的是完全不同的语义：前者只需要最终收敛，允许同轮顺带推进；后者卡死了「步数上限」，每一轮都严格对应「恰好再多飞一段」。看清这一点，图论里绝大多数带边权和步数限制的变体题基本都能套明白。
