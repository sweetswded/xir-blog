---
title: A* 搜索算法（给 Dijkstra 装上指向终点的罗盘）
published: 2026-12-26
description: 在已经走过的距离之外加上到终点的合理估价，A* 用 f = g + h 把搜索火力集中在更有希望的方向上，少踩一大半无效格子。
tags:
  - 算法
  - 图论
  - 最短路径
  - 搜索
  - python
category: 算法
draft: false
---

## 🎯 问题描述

写游戏寻路、地图导航，或者在二维网格里找一条绕开障碍物的最短路径时，[BFS 与 DFS](/posts/bfs与dfs/) 和 [Dijkstra 最短路](/posts/dijkstra最短路/) 都能给出正确答案。可一旦把搜索过程画出来，你多半会觉得它们有点「笨」。

终点明明就在正右边几格开外，Dijkstra 却像往水里丢了颗石子，一圈圈往左、往上、往下均匀扩散。只要左边还有没走过的空地，它就得照样弹出来看一眼，直到波纹终于蹭到终点才肯停。起点到终点的路线只有十来步，大半个地图却被翻了个底朝天。

问题出在哪儿？Dijkstra 心里只有「起点到当前点已经花了多少钱」，对「终点到底在哪个方向」一无所知。

A*（读作 A-star）补上的正是这个缺口：除了记账已走过的代价，它还会顺手估一下「从这里出发，大约还要走多远」。典型应用场景包括：

- [LeetCode 1091. 二进制矩阵中的最短路径](https://leetcode.cn/problems/shortest-path-in-binary-matrix/)：允许八方向移动，求从左上角到右下角的最短路径长度。边权全为 1，普通 BFS 能过，换成 A* 可以明显剪掉远离对角线的搜索分支。
- [LeetCode 773. 滑动谜题](https://leetcode.cn/problems/sliding-puzzle/) / 八数码问题：把每个盘面当成一个状态节点，用曼哈顿距离估算每块拼图归位的最少步数，A* 能很快把搜索拉向目标盘面。
- 游戏里的角色寻路、扫地机器人路径规划、室内地图导航：这类问题几乎都有明确的终点坐标，天然适合用距离来引导搜索。

## ✅ 模板 / 思路解析

### 只改一行优先级：f(n) = g(n) + h(n)

A* 的骨架其实跟 Dijkstra 几乎一模一样，依然维护一个小根堆（习惯叫 Open 集合）和一个已确认展开的集合（Closed 集合）。唯一的变化，是节点在堆里排队的依据从 `g(n)` 换成了：

$$f(n) = g(n) + h(n)$$

拆开看就两项：

- **`g(n)`**：从起点走到节点 `n` 已经付出的真实代价，跟 Dijkstra 里那个 `dist[n]` 是一回事。
- **`h(n)`**：启发函数，用来估算从 `n` 走到终点还需要多少代价。

把 `h(n)` 恒设为 0，A* 当场退化成 Dijkstra；把 `g(n)` 扔掉只看 `h(n)`，它就变成贪心最佳优先搜索——跑得飞快，但遇到墙很容易绕远路。A* 厉害的地方在于两头兼顾：`g(n)` 负责拴住现实成本，不让算法盲目冲进死胡同；`h(n)` 负责指方向，别在背离终点的地方瞎转悠。

在同一张 `7 × 10` 的四方向网格里摆一堵竖墙，从 `S(3, 1)` 走到 `G(3, 8)`，跑出来的差别很直观：

![7×10 四方向网格上，Dijkstra 弹出 60 格找到长度 11 的最短路，带 h 平局决胜的 A* 只弹出 21 格就拿到同样长度的最短路](/assets/images/posts/a-star/dijkstra-vs-astar.png)

两边找到的最短路都是 11 步。Dijkstra 往上下左右铺开了整整 60 格，A* 只有 21 格——差不多省了三分之二的工作量。

### f 值撞车的时候，往哪边走？

如果亲自拿纸笔推一遍上面那张图，你会碰到一个很有意思的现象：第 4 步弹出 `(3, 4)`、刚撞到竖墙 `(3, 5)` 的瞬间，堆里等待展开的 9 个候选格子，算出来的 `f` **竟然全都是 9**。

![第 4 步撞墙瞬间，Open 集合里的 9 个候选格子 f 值都是 9，只有贴墙的 (2, 4) 和 (4, 4) 的 h=5 最小](/assets/images/posts/a-star/f-g-h-grid.png)

原因不难想：四方向网格里每走一步，要么离终点近 1 格（`g+1, h-1`，`f` 不变），要么绕远 1 格（`g+1, h+1`，`f` 加 2）。所以同一批绕路格子常常挤在同一个 `f` 值上。

这时候，堆里第二个比较字段就派上用场了。如果只按 `(f, g, node)` 排，或者干脆随手按坐标顺序排，算法会把 `(3, 0)`、`(2, 1)` 这些往回退的格子也顺手扫一遍——在上面这张图里，没有 `h` 决胜的 A* 一共弹出了 33 格。把堆元素改成 `(f, h, g, node)`，`f` 打平时优先挑 **`h` 更小**（也就是看起来离终点更近）的格子，`(2, 4)` 和 `(4, 4)` 立刻排到队头，弹出次数直接从 33 压到了 21。

改动就几个字符，省下来的探索面积却很实在。

### 启发函数怎么选，才能保证是最短路

A* 不是随便编个估价函数就能保证最优的，它对 `h(n)` 有一条底线：**可采纳性（admissible）**——对任意节点 `n`，都要满足 $h(n) \le h^*(n)$，这里的 $h^*(n)$ 是从 `n` 到终点的真实最短代价。说白了就是宁可估少，绝不能估多。

常见场景的稳妥选择就那么几种：

- **四方向网格**（只能上下左右，每步代价 1）：用**曼哈顿距离** $|x_1 - x_2| + |y_1 - y_2|$。没有障碍时它恰好等于真实步数，有障碍时真实步数只会更大。
- **八方向网格**（允许斜着走，且横竖斜每步代价都是 1）：用**切比雪夫距离** $\max(|x_1 - x_2|, |y_1 - y_2|)$。斜走一步能同时消掉行差和列差，这时候如果还硬用曼哈顿距离，就会**高估**真实步数。
- **八方向网格**（斜走代价为 $\sqrt{2}$）：用八角距离（Octile distance），或者退一步用更保守的欧几里得直线距离。
- **连续平面 / 地图经纬度**：用欧几里得距离或球面大圆距离，两点之间直线总是最短的。

如果写代码时还需要像模板里那样「弹出一次就丢进 `closed` 不再回头」，那最好再多确认一条**一致性（consistent）**：对任意一条边 `u → v`（代价 `w`），满足 $h(u) \le w + h(v)$。上面提到的曼哈顿、切比雪夫和欧几里得距离都满足一致性，所以节点第一次从堆顶弹出时，`g(u)` 已经定死是最优值了，放心放进 `closed` 即可。

反过来，一旦 `h(n)` 高估了真实代价，A* 就可能直接把最优解挡在门外：

![左中两栏展示可采纳的曼哈顿与切比雪夫距离，右栏用 4 节点图演示高估 h(B)=10 会导致 A* 误选代价 9 的路线而错过最优代价 4](/assets/images/posts/a-star/heuristics-comparison.png)

右栏那个 4 节点小图很好记：真正最短的路是 `S → B → G`，总代价 `1 + 3 = 4`。因为把 `B` 的剩余代价错估成 `10`（远高于真实的 `3`），算出的 `f(B) = 11` 被压在堆底；算法先弹出 `A`（`f = 4`），紧接着弹出代价为 `9` 的 `G`（`9 < 11`），直接收工报错答案了。

> 要是你在做的游戏地图大得离谱，偶尔愿意用「稍微绕点远路」换取更快的搜索速度，可以把启发项乘个大于 1 的权重 $f(n) = g(n) + w \cdot h(n)$，这就是**加权 A***。代价是失去严格最优保证（最多不超过最优解的 `w` 倍）。

### 复杂度与几个容易忽略的细节

- **时间和空间**：最坏情况（比如终点被死墙围住，或者 `h = 0`）退化到和 Dijkstra 一样，时间 $O((V + E)\log V)$，空间 $O(V)$。启发函数越贴近真实距离，实际弹出的节点数越少；但也别忘了算 `h(n)` 本身不能太慢，要是算一次估价花的时间比扩展邻居还长，那就得不偿失了。
- **边权不能为负**：和 Dijkstra 同理，如果图里有负权边，节点出堆后还能变得更短，A* 的常规写法就会出错。
- **旧堆元素怎么处理**：Python 的 `heapq` 不支持原地修改优先级，遇到更小的 `ng` 时直接再 `heappush` 一条新记录；弹出时如果节点已经在 `closed` 里（或者 `g > g_score[cur]`），跳过就行。
- **顺手加个起点/终点预判**：写网格题时，别忘了先看一眼起点或终点本身是不是障碍物，能省掉一整轮空跑。

### 实例

下面放两份可直接运行的 Python 代码：一份是跟正文配图完全一致的四方向网格 A*（返回路径和弹出格数），另一份是 [LeetCode 1091](https://leetcode.cn/problems/shortest-path-in-binary-matrix/) 的八方向切比雪夫写法。

```python
import heapq
from math import inf


def astar_grid(
    grid: list[list[int]],
    start: tuple[int, int],
    goal: tuple[int, int],
) -> tuple[list[tuple[int, int]], int]:
    """四方向网格 A* 最短路（0 可走，1 为障碍）。返回 (路径, 弹出节点数)。"""
    rows, cols = len(grid), len(grid[0])

    def manhattan(a: tuple[int, int], b: tuple[int, int]) -> int:
        return abs(a[0] - b[0]) + abs(a[1] - b[1])

    h0 = manhattan(start, goal)
    # 堆元素：(f, h, g, node)。f 相同时优先更小的 h，少扫无关格子
    pq: list[tuple[int, int, int, tuple[int, int]]] = [(h0, h0, 0, start)]
    g_score: dict[tuple[int, int], int] = {start: 0}
    parent: dict[tuple[int, int], tuple[int, int]] = {}
    closed: set[tuple[int, int]] = set()

    while pq:
        _, _, g, cur = heapq.heappop(pq)
        if cur in closed:
            continue
        closed.add(cur)

        if cur == goal:
            path = []
            node = cur
            while node in parent:
                path.append(node)
                node = parent[node]
            path.append(start)
            path.reverse()
            return path, len(closed)

        r, c = cur
        for dr, dc in ((0, 1), (1, 0), (-1, 0), (0, -1)):
            nr, nc = r + dr, c + dc
            nxt = (nr, nc)
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 0:
                ng = g + 1
                if ng < g_score.get(nxt, inf):
                    g_score[nxt] = ng
                    parent[nxt] = cur
                    nh = manhattan(nxt, goal)
                    heapq.heappush(pq, (ng + nh, nh, ng, nxt))

    return [], len(closed)


def shortest_path_binary_matrix(grid: list[list[int]]) -> int:
    """LeetCode 1091：8 方向网格从左上角到右下角的最短路径格子数（不可达返回 -1）。"""
    n = len(grid)
    if grid[0][0] == 1 or grid[n - 1][n - 1] == 1:
        return -1

    goal = (n - 1, n - 1)

    # 8 方向等权移动，切比雪夫距离 max(|Δx|, |Δy|) 严格可采纳
    def chebyshev(r: int, c: int) -> int:
        return max(goal[0] - r, goal[1] - c)

    h0 = chebyshev(0, 0)
    pq: list[tuple[int, int, int, int, int]] = [(1 + h0, h0, 1, 0, 0)]
    best: dict[tuple[int, int], int] = {(0, 0): 1}

    while pq:
        _, _, dist, r, c = heapq.heappop(pq)
        if (r, c) == goal:
            return dist
        if dist > best.get((r, c), inf):
            continue
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if dr == 0 and dc == 0:
                    continue
                nr, nc = r + dr, c + dc
                if 0 <= nr < n and 0 <= nc < n and grid[nr][nc] == 0:
                    nd = dist + 1
                    if nd < best.get((nr, nc), inf):
                        best[(nr, nc)] = nd
                        nh = chebyshev(nr, nc)
                        heapq.heappush(pq, (nd + nh, nh, nd, nr, nc))
    return -1


if __name__ == "__main__":
    # 1. 文中的 7x10 网格示例（与配图完全一致）
    maze = [[0] * 10 for _ in range(7)]
    for wr in (1, 2, 3, 4):
        maze[wr][5] = 1
    path, popped = astar_grid(maze, start=(3, 1), goal=(3, 8))
    print(f"path len: {len(path) - 1}, popped: {popped}")
    print(f"path: {path}")
    assert len(path) - 1 == 11 and popped == 21

    # 2. LeetCode 1091 八方向示例
    grid1 = [[0, 0, 0], [1, 1, 0], [1, 1, 0]]
    ans1 = shortest_path_binary_matrix(grid1)
    print(f"LC 1091 ans: {ans1}")
    assert ans1 == 4

    grid2 = [[1, 0, 0], [1, 1, 0], [1, 1, 0]]
    ans2 = shortest_path_binary_matrix(grid2)
    print(f"LC 1091 blocked ans: {ans2}")
    assert ans2 == -1
```

运行输出：

```text
path len: 11, popped: 21
path: [(3, 1), (3, 2), (3, 3), (3, 4), (4, 4), (5, 4), (5, 5), (5, 6), (4, 6), (3, 6), (3, 7), (3, 8)]
LC 1091 ans: 4
LC 1091 blocked ans: -1
```

平时写搜索题，什么时候顺手换成 A*？很简单：只要你明确知道终点在哪儿，而且手头能写出一个便宜又不会高估的 `h(n)`，给 Dijkstra 多加那一行估价往往就能把搜索树瘦身一大截。反过来，如果根本不知道终点长什么样（比如求起点到**所有**点的最短距离），老老实实用 Dijkstra 或者 BFS 就好，罗盘没目标也指不出方向。
