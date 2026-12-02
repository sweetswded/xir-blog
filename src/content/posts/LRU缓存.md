---
title: LRU 缓存（用哈希表加双向链表实现 O(1) 读写）
published: 2026-12-02
description: 结合哈希表的 O(1) 查找与双向链表的 O(1) 节点挪动，实现固定容量下的最近最少使用缓存淘汰策略
tags:
  - 算法
  - 数据结构
  - python
category: 算法
draft: false
---

## 🎯 问题描述

内存总是有限的。不管是数据库页缓存、浏览器本地资源，还是后端服务里的热点数据，都绕不开一个现实问题：缓存空间塞满了，新数据要进来，该把哪条旧数据请出去？

最常用的办法之一叫 **LRU（Least Recently Used，最近最少使用）**。它的直觉很朴素：一条数据如果刚刚被读过或写过，接下来大概率还会被用到；反过来，一条晾在角落里很久没人碰的数据，继续占着坑位就不划算了，空间不够时优先淘汰它。

[LeetCode 146. LRU 缓存](https://leetcode.cn/problems/lru-cache/) 把这个需求提炼成了一道非常经典的面试题，要求设计一个固定容量 `capacity` 的缓存结构，同时满足两个操作都在 **O(1)** 平均时间内完成：

- `get(key)`：如果 `key` 存在，返回对应的 `value`，并把这条记录标记为“刚刚使用过”；不存在就返回 `-1`。
- `put(key, value)`：如果 `key` 已经在缓存里，更新它的 `value` 并刷新为最近使用；如果是新 `key`，直接写入，写入后若总条数超过了 `capacity`，就把最久没被访问的那条记录删掉。

难题恰恰卡在这个 **O(1)** 上。只用哈希表，查和改都很快，可它不记先后顺序，想找最老的那条就得全表扫一遍；只用链表，把节点挪到头部很快，可按 `key` 找节点又得从头走到尾，掉回 O(n)。把这两样拼到一起，各自的短板刚好被对方补齐。

## ✅ 模板 / 思路解析

把职责拆开，结构一下子就清楚了：

- **哈希表 `cache`**：存 `key -> 链表节点引用`。拿到一个 `key`，直接跳到它在内存里的节点位置，省掉遍历。
- **双向链表**：按访问时间排成一列。靠近 `head` 的是最近刚碰过的热数据，靠近 `tail` 的是凉透了的冷数据。

![哈希表保存 key 到链表节点的引用，双向链表按访问新旧顺序维护冷热数据](/assets/images/posts/lru-cache/lru-structure.png)

真正写起来，有两个不起眼却最省事的设计。

**先给双向链表两端各加一个哨兵节点 `head` 和 `tail`。**
不加哨兵的话，每次插删节点都得写一堆 `if node.prev is None`、`if head == tail` 的分支，稍微漏一种边界（比如 `capacity == 1` 或空链表）就会报空指针。提前在两端放上不存业务数据的虚拟节点，初始化时让 `head.next = tail`、`tail.prev = head`，之后任何真实节点前后一定都有邻居，摘除和插入的代码都能压成四行固定赋值。

**节点里除了 `val`，还得冗余存一份 `key`。**
只看 `get(key)`，确实用不到 `node.key`。可等到缓存满容、准备淘汰最冷节点 `tail.prev` 时，你需要顺手把它从哈希表里也删掉。如果节点身上没带 `key`，你手里攥着这个待淘汰的节点，却不知道该执行 `del cache[?]`，哈希表里就会留下一条永远清不掉的脏引用。

至于为什么一定要用**双向**链表而不是单向链表：删除任意节点 `node` 时，必须改掉它前驱节点的 `next` 指针。单向链表拿不到前驱，还得从头再找一遍，O(1) 就破功了。

有了这套骨架，`get` 和 `put` 的所有顺序调整其实只依赖两个小动作：`remove(node)` 把节点从当前位置摘下来，`add_to_head(node)` 把它插到 `head` 后面。

![get 命中时将节点挪到表头，满容量 put 新键时在插入表头后淘汰 tail.prev 并同步删除哈希表键](/assets/images/posts/lru-cache/lru-operations.png)

把两种操作串起来过一遍边界：

- `get(key)`：先查 `cache`。没命中直接返回 `-1`；命中了就把节点摘下来再挂到 `head` 后面，返回 `node.val`。
- `put(key, value)`：先查 `cache`。如果 `key` 已经存在，千万别新建节点，只改原节点的 `val` 并移到表头——顺带一提，更新已有键不会让缓存变长，自然不会触发淘汰。如果 `key` 是新的，建节点、插表头、写进 `cache`，然后判断 `len(cache) > capacity`，超了就摘掉 `tail.prev` 并从 `cache` 中删掉对应的 `key`。

复杂度很干净：`get` 和 `put` 都是哈希查表加上常数次指针修改，时间复杂度 **O(1)**；哈希表和链表最多各存 `capacity` 个元素，空间复杂度 **O(capacity)**。

### 实例

下面是手写双向链表加哈希表的完整 Python 实现，不依赖语言内置的有序字典，逻辑能直接平移到 C++、Java 或 Go：

```python
from __future__ import annotations


class Node:
    __slots__ = ("key", "val", "prev", "next")

    def __init__(self, key: int = 0, val: int = 0) -> None:
        self.key = key
        self.val = val
        self.prev: Node | None = None
        self.next: Node | None = None


class LRUCache:
    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self.cache: dict[int, Node] = {}
        # 哨兵节点，避免判空分支
        self.head = Node()
        self.tail = Node()
        self.head.next = self.tail
        self.tail.prev = self.head

    def _remove(self, node: Node) -> None:
        prev_node = node.prev
        next_node = node.next
        assert prev_node is not None and next_node is not None
        prev_node.next = next_node
        next_node.prev = prev_node

    def _add_to_head(self, node: Node) -> None:
        first = self.head.next
        assert first is not None
        node.prev = self.head
        node.next = first
        self.head.next = node
        first.prev = node

    def _move_to_head(self, node: Node) -> None:
        self._remove(node)
        self._add_to_head(node)

    def get(self, key: int) -> int:
        node = self.cache.get(key)
        if node is None:
            return -1
        self._move_to_head(node)
        return node.val

    def put(self, key: int, value: int) -> None:
        node = self.cache.get(key)
        if node is not None:
            node.val = value
            self._move_to_head(node)
            return

        new_node = Node(key, value)
        self.cache[key] = new_node
        self._add_to_head(new_node)

        if len(self.cache) > self.capacity:
            lru = self.tail.prev
            assert lru is not None and lru is not self.head
            self._remove(lru)
            del self.cache[lru.key]


if __name__ == "__main__":
    lru = LRUCache(2)
    lru.put(1, 10)
    lru.put(2, 20)
    print(lru.get(1))  # 命中 1，返回 10，此时 2 变为最久未用
    lru.put(3, 30)     # 容量已满，淘汰 key=2
    print(lru.get(2))  # 已被淘汰，返回 -1
    lru.put(4, 40)     # 容量已满，淘汰 key=1
    print(lru.get(1))  # 返回 -1
    print(lru.get(3))  # 返回 30
    print(lru.get(4))  # 返回 40
```

在 Python 业务代码里，如果只是图省事，标准库的 `collections.OrderedDict`（配合 `move_to_end` 和 `popitem(last=False)`）或者函数装饰器 `functools.lru_cache` 已经把这套机制封装好了。不过真正动手写一遍双向链表，才能看清“O(1) 定位 + O(1) 调序”背后的指针配合——遇到需要给缓存加上过期时间、或者进阶到 LFU（最不经常使用）淘汰策略时，思路都能直接接得上。
