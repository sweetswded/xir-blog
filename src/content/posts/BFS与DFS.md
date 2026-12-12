---
title: BFS 与 DFS（广度优先与深度优先搜索）
published: 2026-12-12
description: 用队列按层扩散、用递归或栈纵深探索，掌握树与图遍历及无权最短路的两套基础框架
tags:
  - 算法
  - 图论
  - 搜索
  - python
category: 算法
draft: false
---

## 🎯 问题描述

写业务或刷题时，经常会碰到两类看起来很像的问题。一类是给你一张二维网格地图，上面标着陆地和海水，问一共有几座互不相连的岛屿（对应 [LeetCode 200. 岛屿数量](https://leetcode.cn/problems/number-of-islands/)）；另一类是盒子里放着新鲜橘子和几个已经腐烂的橘子，腐烂每分钟会向四周扩散一格，问最少几分钟后所有橘子都会烂掉（对应 [LeetCode 994. 腐烂的橘子](https://leetcode.cn/problems/rotting-oranges/)）。

两道题都需要从某些起点出发，把能走到的格子不重不漏地扫一遍。区别在于：数岛屿只关心“哪些格子连成一片”，怎么走都行；算时间则必须回答“最少要走几步”。

面对这种连通性与最短步数问题，最常用的工具就是 **BFS（广度优先搜索，Breadth-First Search）** 和 **DFS（深度优先搜索，Depth-First Search）**。它们思路简单，但几乎所有树、图、回溯和状态空间搜索的题都长在这两套骨架上。

## ✅ 模板 / 思路解析

把图或树想象成一座走迷宫的岔路口。站在起点时，两条搜索策略走的是完全不同的路子：

- **BFS**：像往平静的水面丢进一颗石子，波纹一圈一圈往外推。离起点 `1` 步的点没全看遍之前，绝不急着去看距离 `2` 步的点。实现上靠**队列（Queue）**——新发现的邻居排到队尾，每次从队头取点继续往外扩。
- **DFS**：像进了迷宫选一条岔路一直往前摸，直到撞墙或者无路可走，才退回上一个分岔口换另一条。实现上靠**递归**（隐式调用栈）或手写**栈（Stack）**。

同一棵 7 个节点的树，两种策略跑出来的访问次序截然不同：

![同一棵树上的遍历顺序对比：BFS 借助队列一层层横扫，DFS 沿着一条分支扎到底再回溯](/assets/images/posts/bfs-and-dfs/bfs-vs-dfs-order.png)

顺序不同，各自擅长的场景也就分开了。

如果题目只要求**遍历所有连通区域**、**判断两点能否到达**，或者需要在遍历中记录路径、做**回溯剪枝**（比如全排列、N 皇后），DFS 往往写起来最省事，几行递归就能搞定。

但只要问题变成**在无权图（每条边代价相同）里求最少步数**，就必须交给 BFS。原因很朴素：队列保证先入先出，所有距离起点为 `d` 的节点，一定排在距离为 `d + 1` 的节点前面出队。当搜索第一次摸到终点时，当前层数就是从起点出发的最短距离，不可能存在更短的绕路。

![网格上的 BFS 扩散过程：队列里的格子按距离 d 从小到大依次出队，首次到达终点时的步数即为最短路](/assets/images/posts/bfs-and-dfs/grid-bfs-shortest-path.png)

如果换成 DFS 去找最短路，它可能顺着一条弯路先摸到了终点，拿到一个偏大的步数，后面还得把所有路径穷举完才能确认最小值，效率会差一大截。

写代码时有三个地方最容易踩坑：

- **BFS 必须在“入队时”标记已访问**：很多人习惯在节点出队那一刻才把它放进 `visited`。这样一来，同一层里相邻的两个格子会同时把共同的邻居塞进队列，随着层数变深，队列里的重复节点会呈指数级膨胀，轻则超时，重则内存溢出。入队即标记，每个点最多进队一次。
- **多源 BFS 直接把所有起点一起入队**：像“腐烂的橘子”那样有多个初始腐烂点时，不需要对每个点单独跑一遍 BFS，只要开局把所有腐烂坐标全放进队列，它们天然处于第 `0` 层，后面的扩散逻辑和单源完全一样。
- **留意 Python 的递归深度限制**：Python 默认调用栈上限在 `1000` 层左右。遇到几万个节点的长链状图或大网格时，递归 DFS 会直接抛出 `RecursionError`，这时换用显式栈或者改写为 BFS 会稳妥得多。

复杂度方面，设图中有 `V` 个顶点、`E` 条边，由于每个顶点最多被访问一次、每条边最多被检查两次（无向图），BFS 和 DFS 的时间复杂度都是 `O(V + E)`，空间复杂度（队列、栈以及 `visited` 集合）为 `O(V)`。落实到 `m × n` 的二维网格上，顶点数就是格子总数，时间和空间复杂度均为 `O(m * n)`。

### 实例

下面分别给出 DFS 统计岛屿数量（LeetCode 200）和 BFS 求解网格最短路径的 Python 实现，其中网格测试样例与上面第二张示意图完全一致：

```python
from collections import deque


def num_islands(grid: list[list[str]]) -> int:
    """使用 DFS 统计二维网格中岛屿（'1' 连通块）的数量。"""
    if not grid or not grid[0]:
        return 0

    rows, cols = len(grid), len(grid[0])
    visited = set()

    def dfs(r: int, c: int) -> None:
        if (
            r < 0
            or r >= rows
            or c < 0
            or c >= cols
            or grid[r][c] != "1"
            or (r, c) in visited
        ):
            return
        visited.add((r, c))
        dfs(r + 1, c)
        dfs(r - 1, c)
        dfs(r, c + 1)
        dfs(r, c - 1)

    count = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1" and (r, c) not in visited:
                dfs(r, c)
                count += 1
    return count


def shortest_path_bfs(
    grid: list[list[int]], start: tuple[int, int], target: tuple[int, int]
) -> int:
    """使用 BFS 计算 0/1 网格（0 可走，1 为障碍）从 start 到 target 的最少步数，不可达返回 -1。"""
    if start == target:
        return 0

    rows, cols = len(grid), len(grid[0])
    queue = deque([(start[0], start[1], 0)])
    visited = {start}  # 入队时立即标记，避免重复入队

    while queue:
        r, c, dist = queue.popleft()
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nr, nc = r + dr, c + dc
            if (
                0 <= nr < rows
                and 0 <= nc < cols
                and grid[nr][nc] == 0
                and (nr, nc) not in visited
            ):
                if (nr, nc) == target:
                    return dist + 1
                visited.add((nr, nc))
                queue.append((nr, nc, dist + 1))

    return -1


if __name__ == "__main__":
    island_map = [
        ["1", "1", "0", "0", "0"],
        ["1", "1", "0", "0", "0"],
        ["0", "0", "1", "0", "0"],
        ["0", "0", "0", "1", "1"],
    ]
    print("岛屿数量:", num_islands(island_map))  # 输出: 3

    maze = [
        [0, 0, 1, 0, 0],
        [0, 0, 1, 0, 0],
        [0, 1, 0, 1, 0],
        [0, 0, 0, 0, 0],
    ]
    print("最短步数:", shortest_path_bfs(maze, (0, 0), (3, 4)))  # 输出: 7
```
