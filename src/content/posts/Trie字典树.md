---
title: Trie 字典树（按字符分叉存储字符串，实现 O(L) 前缀检索）
published: 2026-12-05
description: 把字符串的公共前缀折叠进同一条树形路径，在只与词长成正比的时间内完成精确查找与前缀匹配
tags:
  - 算法
  - 数据结构
  - 字符串
  - python
category: 算法
draft: false
---

## 🎯 问题描述

在搜索框里敲下 `"ap"`，下拉列表立刻跳出 `"app"`、`"apple"`、`"apt"`；在代码编辑器里刚打两个字母，自动补全已经列出一排候选标识符。这类场景要解决的都是同一类查询：手里有一份动态增长的词表，需要高频判断**某个完整单词在不在里面**，或者**有没有单词以指定前缀开头**。

对应到算法题上，就是经典的 [LeetCode 208. 实现 Trie (前缀树)](https://leetcode.cn/problems/implement-trie-prefix-tree/)。

如果只查完整单词，用哈希表（Python 里的 `set`）已经够快了，平均 `O(L)` 就能算出结果（`L` 是单词长度）。麻烦出在“前缀查询”上：哈希函数会把 `"app"` 和 `"apple"` 散列到完全无关的桶里，哪怕词表里有十万个词，想问一句“有没有以 `ap` 开头的”，也只能老老实实把整个集合从头扫一遍，每次查询都要花掉 `O(N * L)` 的时间。

**Trie（字典树，也叫前缀树）**换了一种存法：不再把每个单词当成一整块黑盒去算哈希，而是拆成单个字符，顺着一棵多叉树逐层往下挂。前缀一样的词，前面几步走的是同一条路。

## ✅ 模板 / 思路解析

把 `"app"`、`"apple"`、`"apt"`、`"bat"` 依次塞进一棵字典树，长相大概是这样：

![插入 app、apple、apt、bat 后的字典树结构，公共前缀 ap 共享节点，绿色双圈标出完整单词的终点](/assets/images/posts/trie/trie-structure.png)

看这张图，有两个设计细节特别容易在初学时弄混：

- **字符存在“边”上，而不是节点里**。根节点 `root` 本身不代表任何字符，往下每走一条边就拼出一个新字符。图里在圆圈中写上 `a`、`ap`、`app`，只是为了方便看出从根走到这里已经拼出了什么，代码里节点本身通常不存这段前缀字符串。
- **每个节点都要带一个布尔标记 `is_end`**。光看路径，`"app"` 和 `"ap"` 都在 `"apple"` 这条支线上。之所以 `"app"` 算词表里的词、`"ap"` 不算，全靠 `app` 那个节点把 `is_end` 标成了 `True`，而 `ap` 节点的 `is_end` 还是 `False`。

想清楚结构，三个核心操作写起来几乎是同一段循环：

1. **插入 `insert(word)`**：从 `root` 出发，逐个读 `word` 的字符 `ch`。如果当前节点的子节点映射里还没有 `ch`，就新建一个空节点挂上去；然后把指针移到这个子节点。整串走完后，把落脚节点的 `is_end` 置为 `True`。
2. **精确查找 `search(word)`**：同样从 `root` 按字符往下走。中途只要某个字符找不到对应的边，立刻返回 `False`。顺利走完所有字符后，不能直接判真，还得看落脚节点的 `is_end` 是不是 `True`。
3. **前缀判断 `starts_with(prefix)`**：把 `search` 的遍历逻辑原封不动搬过来，只是走完之后**不用检查 `is_end`**——只要路径没断，就说明词表里至少有一个词以 `prefix` 开头，直接返回 `True`。

把这三种查询摆在一起看，差别会更清楚：

![在同一棵字典树上执行 search("app")、search("ap") 和 startsWith("ap") 的路径与返回值对比](/assets/images/posts/trie/trie-search-vs-prefix.png)

写代码时，每个节点的子节点表一般有两种存法：

- **哈希表 `dict`**（`children: dict[str, TrieNode]`）：写起来最省心，不挑字符集——英文大小写、数字、下划线甚至中文都能直接塞进去，节点稀疏时也省内存。
- **定长数组**（比如只含小写字母时的 `[None] * 26`）：省去哈希开销，在 LeetCode 刷题或极端性能场景下常数更小；缺点是字符集一大，每个空节点都要占一整段数组空间，浪费比较明显。

顺带提几个容易踩坑的边界：

- **空字符串 `""`**：如果业务允许插入空串，上面的循环一次都不执行，会直接把 `root.is_end` 标成 `True`，`search("")` 也能正常工作；按需决定是否拦截空输入即可。
- **重复插入同一个词**：不需要额外特判，沿原路径走到终点再把 `is_end` 赋一次 `True` 就行。如果要统计每个单词插了几次，把布尔值 `is_end` 换成整数计数 `end_count` 会更顺手。
- **删除单词**：很多人会直接把整条路径删掉，结果误伤了共享前缀的兄弟词。稳妥的做法要么是只把终点的 `is_end` 改回 `False`（懒删除），要么回溯时只回收既没有子节点、又不是其他词终点的空分支。

算一下开销：设待查或待插字符串长度为 `L`，词表总字符数为 `S`，字符集大小为 `Σ`。`insert`、`search`、`starts_with` 每次都只顺着树往下走最多 `L` 步，时间复杂度都是 **`O(L)`**，跟词表里存了多少个词无关。空间上，最坏情况是所有词毫无公共前缀、每个字符各占一个节点；用 `dict` 存边大约是 `O(S)`，换成定长数组则是 `O(S * Σ)`。

### 实例

下面用 Python 实现一棵基于 `dict` 的字典树。除了 LeetCode 208 要求的三个标准方法外，还顺手补了一个 `words_with_prefix`，演示搜索框自动补全是怎么在定位到前缀节点后通过 DFS 收集候选词的：

```python
class TrieNode:
    __slots__ = ("children", "is_end")

    def __init__(self) -> None:
        self.children: dict[str, TrieNode] = {}
        self.is_end: bool = False


class Trie:
    def __init__(self) -> None:
        self.root = TrieNode()

    def _find_node(self, text: str) -> TrieNode | None:
        """沿字符逐层向下走，路径中断则返回 None。"""
        node = self.root
        for ch in text:
            if ch not in node.children:
                return None
            node = node.children[ch]
        return node

    def insert(self, word: str) -> None:
        node = self.root
        for ch in word:
            if ch not in node.children:
                node.children[ch] = TrieNode()
            node = node.children[ch]
        node.is_end = True

    def search(self, word: str) -> bool:
        node = self._find_node(word)
        return node is not None and node.is_end

    def starts_with(self, prefix: str) -> bool:
        return self._find_node(prefix) is not None

    def words_with_prefix(self, prefix: str) -> list[str]:
        """返回词表中所有以 prefix 开头的单词（按字典序）。"""
        start = self._find_node(prefix)
        if start is None:
            return []

        result: list[str] = []
        path = list(prefix)

        def dfs(node: TrieNode) -> None:
            if node.is_end:
                result.append("".join(path))
            for ch in sorted(node.children):
                path.append(ch)
                dfs(node.children[ch])
                path.pop()

        dfs(start)
        return result


if __name__ == "__main__":
    trie = Trie()
    for w in ["app", "apple", "apt", "bat"]:
        trie.insert(w)

    print(trie.search("app"))            # True
    print(trie.search("ap"))             # False
    print(trie.starts_with("ap"))        # True
    print(trie.words_with_prefix("ap"))  # ['app', 'apple', 'apt']
```

把 `search` 和 `starts_with` 的公共遍历抽成 `_find_node` 后，代码短了一截，也能一眼看出两者的唯一差别就在 `node.is_end`。实际做自动补全时，如果前缀下面挂着几万个词，记得给 `words_with_prefix` 加一个 `limit` 上限提前终止 DFS，别一口气把整棵子树全翻出来。
