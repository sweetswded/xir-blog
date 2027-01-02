---
title: LCA 最近公共祖先（用倍增跳跃把树上祖先查询压到 O(log n)）
published: 2027-01-02
description: 给树上每个节点提前存下向上跳 1、2、4、8… 步的落点，把任意两点的最近公共祖先查询从逐层爬升压到 O(log n)。
tags:
  - 算法
  - 树
  - 图论
  - python
category: 算法
draft: false
---

## 🎯 问题描述

在 Git 里执行 `git merge` 时，版本库要找两条分支最早分叉的那个提交；浏览器处理事件冒泡或渲染差异时，要找两个 DOM 节点共同的父容器；树上两点之间的最短路径长度，拆开看也是 `depth[u] + depth[v] - 2 * depth[lca(u, v)]`。这些事落到数据结构里，问的都是同一个东西：**最近公共祖先（Lowest Common Ancestor，简称 LCA）**——在有根树里，同时是节点 `u` 和节点 `v` 的祖先、并且离它们最近的那个节点（一个节点本身也算自己的祖先）。

如果你只需要查一次，比如 [LeetCode 236. 二叉树的最近公共祖先](https://leetcode.cn/problems/lowest-common-ancestor-of-a-binary-tree/)，写个十几行的后序 DFS 就收工了，时间 $O(n)$，干净利落。

麻烦出在“反复查”上。假如树有 $10^5$ 个节点，外面再给你 $10^5$ 次查询 `(u, v)`：每次都重跑 DFS，或者让两个节点顺着 `parent` 指针一步步往上蹭，碰到一条退化成链的树，总开销直接冲到 $10^{10}$。另一个很像的场景是 [LeetCode 1483. 树节点的第 K 个祖先](https://leetcode.cn/problems/kth-ancestor-of-a-tree-node/)，同样要求你把“向上跳 `k` 步”压到对数级别。

**倍增法（Binary Lifting）**专门治这种“多查询、长路径”。它的想法和 [快速幂](/posts/快速幂/) 如出一辙：与其一步步爬，不如把任意步数拆成 2 的幂次相加，提前给每个节点备好“跳 1 步、2 步、4 步、8 步……”的落脚点。

## ✅ 模板 / 思路解析

### 先造一张跳跃表 `up[u][k]`

定义 `up[u][k]` 表示节点 `u` 向上走 $2^k$ 步到达的祖先；要是中途越过了根节点，就记作 `-1`。

这张表不用每格都暴力往上爬。`k = 0` 就是直接父节点，`up[u][0] = parent[u]`。剩下的层数可以直接拼出来：想从 `u` 跳 $2^k$ 步，拆成“先跳 $2^{k-1}$ 步到半路，再从半路跳 $2^{k-1}$ 步”就行：

$$\text{up}[u][k] = \text{up}\big[\text{up}[u][k-1]\big][k-1]$$

只要前提 `up[u][k-1] != -1` 成立，这一行就能在 $O(1)$ 里填好。以一棵 10 个节点的树为例（根节点 `0` 深度为 `0`），树高不超过 4，所以 `k` 只需要存 `0, 1, 2` 三列：

![节点 9 向上跳 1、2、4 步分别落到 7、3、0；右侧 up 表里 up[9][2] 直接借用 up[9][1]=3 和 up[3][1]=0 拼接得出](/assets/images/posts/lca-binary-lifting/lca-binary-lifting-table.png)

拿节点 `9` 验算一下：`up[9][0] = 7`（父节点），`up[9][1] = up[7][0] = 3`（爷爷节点），再往上跳 4 步就是 `up[9][2] = up[up[9][1]][1] = up[3][1] = 0`。顺手也能算第 `k` 个祖先：比如从 `9` 往上走 3 步，`3` 的二进制是 `11`，先跳 $2^0=1$ 步到 `7`，再跳 $2^1=2$ 步到 `1`，两次查表就到了。

整张表要开多少列？节点总数为 `n` 时，最大步长不超过 `n - 1`，取 `LOG = n.bit_length()` 就够用（比如 `n = 10` 时 `LOG = 4`，覆盖 $2^0$ 到 $2^3$；如果习惯按最大深度来定，也可以只开到 `max_depth.bit_length()`）。

### 查询怎么走：先拉齐深度，再一起往上跳

有了 `up` 表和每个节点的深度 `depth`，查 `lca(u, v)` 就剩两段动作。还是用上面那棵 10 个节点的树，走一遍 `lca(9, 8)`：

1. **先把深的拉齐。** 比较 `depth[u]` 和 `depth[v]`，如果 `depth[u] < depth[v]` 就交换它们，保证 `u` 总是更深的那个。算差值 `diff = depth[u] - depth[v]`，把 `diff` 按二进制位拆开，哪一位是 `1`，就让 `u` 跳对应的 $2^k$ 步。查 `lca(9, 8)` 时，`diff = 4 - 3 = 1`，`9` 跳 $2^0 = 1$ 步到 `7`，两边都落到深度 `3`。要是这一步拉齐完发现 `u == v`，说明浅的那个节点本来就是另一个的祖先（比如 `lca(9, 3)` 拉齐 2 步后直接撞到 `3`），当场返回就行。
2. **没撞上，就从大到小试跳。** 循环 `k` 从 `LOG - 1` 降到 `0`：只要 `up[u][k] != up[v][k]`，就说明跳这么多步**还没碰到**公共祖先，放心让 `u` 和 `v` 同时跳上去；要是 `up[u][k] == up[v][k]`，哪怕不是 `-1`，也有可能已经跳过了头，稳妥起见**原地不动**。

![查询 LCA(9, 8) 分两阶段：先让节点 9 跳 1 步到 7 与节点 8 拉齐深度，再从大到小试跳停在 3 和 4，最后返回 up[3][0]=1](/assets/images/posts/lca-binary-lifting/lca-query-walkthrough.png)

这一段最容易让人犯迷糊的地方在于：为什么“跳上去后相等就跳过”，最后反而能精确停在 LCA 正下方？

可以这么想：从 `k = LOG - 1` 往下扫，其实是在逐位凑出 `u` 到 LCA 的距离减 1——记作 `d - 1`。任意正整数都能唯一拆成若干个 2 的幂次。只要 `u` 和 `v` 还没停在 LCA 的两个不同子节点上，剩下来的高位一定能把它们往靠近 LCA 的方向再推一段，而且绝不会踩上 LCA（因为判断条件卡死了 `up[u][k] != up[v][k]`）。等 `k = 0` 也试完，`u` 和 `v` 刚好各就各位，头顶上那一格 `up[u][0]` 必然是 LCA。

看图里 `lca(9, 8)` 的收尾也能验证：`7` 和 `8` 在 `k = 2` 时祖先都是 `-1`（不动），在 `k = 1` 时祖先都是 `1`（怕跳多，还是不动），到了 `k = 0`，`up[7][0] = 3`、`up[8][0] = 4`，两者不等，同时跳上去；循环结束返回 `up[3][0] = 1`。

顺便提两个写代码时常踩的坑：

- **别拿 `up[u][k] != -1` 当唯一条件。** 两个点越界后都是 `-1`，此时 `up[u][k] != up[v][k]` 本身就是 `False`，自动被跳过，不会真把 `u` 或 `v` 赋值成 `-1`。
- **递归 DFS 容易在链状树上爆栈。** Python 默认递归深度只有 1000，题目给一棵 $10^5$ 节点的链状树，递归版预处理直接 `RecursionError`。下面实例里改用显式栈做迭代 BFS/DFS 来算 `depth` 和 `up[u][0]`，不管树长多歪都稳。
- **别硬把 `n = 1` 或无根树忘掉。** 无根树输入的是边表 `edges`，先指定一个根（常用 `0`）建邻接表遍历一次定好父子方向；另外 `n = 1` 时 `LOG = (1).bit_length() = 1`，虽然根本用不到跳跃，表结构依然合法不会越界。

### 什么时候用倍增，什么时候不用

不同方案的开销摊在桌面上一眼就能分清：

![单次 DFS、暴力上爬与倍增法在预处理、单次查询和额外空间上的对比，以及 n=q=10^5 时的总操作量级差异](/assets/images/posts/lca-binary-lifting/lca-complexity-comparison.png)

- 只问一次，或者给的是不带 `parent` 指针的二叉树节点对象（如 LeetCode 236）：老老实实写后序 DFS，少花空间也没必要建表。
- 树结构静态、查询次数多，或者还要顺手查“第 `k` 个祖先”“两点距离”“路径上的边权最大值”：倍增法最顺手。预处理 $O(n \log n)$，单次查询 $O(\log n)$，空间 $O(n \log n)$，代码三十来行，思路也比 Tarjan 离线或树链剖分好记不少。
- 如果树会动态加边拆边，静态倍增表就不灵了，得换别的结构；如果内存卡得特别死，也可以看看基于欧拉序 + ST 表（依然 $O(n \log n)$）或树链剖分（空间降到 $O(n)$，写起来长一截）。

### 实例

下面把预处理、`kth_ancestor` 和 `lca` 封装成一个独立的 `BinaryLiftingLCA` 类，输入可以是任意无根树的边列表 `edges`（节点编号 `0 ~ n-1`），用迭代 BFS 建表避免爆栈：

```python
from collections import deque


class BinaryLiftingLCA:
    def __init__(self, n: int, edges: list[tuple[int, int]], root: int = 0) -> None:
        self.n = n
        self.log = max(1, n.bit_length())
        self.depth = [0] * n
        self.up = [[-1] * self.log for _ in range(n)]

        adj = [[] for _ in range(n)]
        for a, b in edges:
            adj[a].append(b)
            adj[b].append(a)

        # 用 BFS 定出父节点与深度，避免链状树触发 Python 递归上限
        visited = [False] * n
        visited[root] = True
        queue = deque([root])
        order = [root]

        while queue:
            u = queue.popleft()
            for v in adj[u]:
                if visited[v]:
                    continue
                visited[v] = True
                self.depth[v] = self.depth[u] + 1
                self.up[v][0] = u
                queue.append(v)
                order.append(v)

        # 按 BFS 序自顶向下填表，保证 up[u][k-1] 的祖先都已算完
        for u in order:
            for k in range(1, self.log):
                mid = self.up[u][k - 1]
                if mid == -1:
                    break
                self.up[u][k] = self.up[mid][k - 1]

    def kth_ancestor(self, node: int, k: int) -> int:
        if k > self.depth[node]:
            return -1
        for i in range(self.log):
            if k & (1 << i):
                node = self.up[node][i]
                if node == -1:
                    return -1
        return node

    def lca(self, u: int, v: int) -> int:
        if self.depth[u] < self.depth[v]:
            u, v = v, u

        # 1. 拉齐深度
        diff = self.depth[u] - self.depth[v]
        u = self.kth_ancestor(u, diff)
        if u == v:
            return u

        # 2. 从大步到小步同步上跳，停在 LCA 的正下方
        for k in range(self.log - 1, -1, -1):
            if self.up[u][k] != self.up[v][k]:
                u = self.up[u][k]
                v = self.up[v][k]

        return self.up[u][0]

    def distance(self, u: int, v: int) -> int:
        ancestor = self.lca(u, v)
        return self.depth[u] + self.depth[v] - 2 * self.depth[ancestor]


if __name__ == "__main__":
    edges = [
        (0, 1), (0, 2),
        (1, 3), (1, 4), (2, 5),
        (3, 6), (3, 7), (4, 8),
        (7, 9),
    ]
    solver = BinaryLiftingLCA(10, edges, root=0)

    print("kth_ancestor(9, 3) =", solver.kth_ancestor(9, 3))  # 1
    print("lca(9, 8)          =", solver.lca(9, 8))             # 1
    print("lca(9, 3)          =", solver.lca(9, 3))             # 3
    print("lca(6, 5)          =", solver.lca(6, 5))             # 0
    print("distance(9, 8)     =", solver.distance(9, 8))        # 5
```

留意填表时的循环顺序：外层按 BFS 序 `order` 遍历节点，内层 `k` 从 `1` 递增到 `self.log - 1`。因为 BFS 保证每个节点的父亲总排在它前面，计算 `up[u][k]` 时，`up[mid][k-1]` 一定早已填好；要是改成随便按编号遍历 `range(n)`，就得把 `k` 放在外层循环、`u` 放在内层循环才不会读到未初始化的 `-1`。
