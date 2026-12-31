## 学习目标

两个请求各要等 0.2 秒。先查知识库，再查用户偏好，需要约 0.4 秒。如果它们互不依赖，能把等待时间缩短到多少？

学完这一章，你将能做到三件事。

- 区分创建协程和启动任务。
- 用 `asyncio.gather` 并发等待两个独立的 I/O 操作。
- 根据耗时判断事件循环是否被阻塞。

**先想一想**　你用过 `Promise.all` 吗？如果已经熟悉并发等待，可以从目录直接进入「对比实验」。

## 从 Promise 到协程

在 JavaScript 里，调用异步函数时，函数体会先同步执行到第一个暂停点。把两个调用传给 `Promise.all` 时，它们都已经开始了。

```typescript
async function lookup(name: string) {
  console.log(name)
  return name
}
const pending = lookup("知识库")
console.log("已创建")
```

上面先打印「知识库」，再打印「已创建」。可以在 TypeScript Playground 中观察输出。

Python 有个关键区别。调用 `async def` 定义的函数，只会创建一个协程对象。试着预测下面两行输出的顺序。

```python
import asyncio

async def lookup(name: str):
    print(name)
    return name

pending = lookup("知识库")
print("已创建")
asyncio.run(pending)
```

保存为 `order.py`，用 Python 3.11 或更高版本执行 `python3 order.py`，无需安装第三方包。先打印「已创建」，等事件循环运行协程后才打印「知识库」。

## 事件循环如何工作

可以把事件循环想成一个调度员。一个任务在等网络回复时，调度员可以让另一个就绪任务继续执行。

1. `asyncio.run(main())` 创建事件循环并运行入口协程。
2. `await` 等待可等待对象的结果。如果此时需要挂起，控制权就交回事件循环。
3. `asyncio.gather(a(), b())` 把传入的协程调度为任务。两个任务在等待 I/O 时可以相互让出执行机会。

**结果顺序**　即使 B 先结束，`gather` 仍按传入顺序返回 A、B 的结果。它不会自动把 CPU 密集的计算分到不同的核上。

## 对比实验

**运行环境**　电脑上的 Python 3.11+，仅使用标准库。把代码保存为 `compare.py`，在终端运行 `python3 compare.py`。

**输入**　A、B 各等待 0.2 秒，用休眠模拟网络 I/O，无需联网。依次测试顺序等待、并发等待和阻塞调用。

```python
import asyncio
import time

async def fetch(name, blocking=False):
    if blocking:
        time.sleep(0.2)
    else:
        await asyncio.sleep(0.2)
    return name

async def main():
    for mode in ("顺序", "并发", "阻塞"):
        start = time.perf_counter()
        if mode == "顺序":
            result = [await fetch("A"), await fetch("B")]
        else:
            block = mode == "阻塞"
            result = await asyncio.gather(
                fetch("A", block), fetch("B", block)
            )
        elapsed = time.perf_counter() - start
        print(mode, result, f"{elapsed:.2f}s")

asyncio.run(main())
```

**预期输出**　机器负载会造成小幅波动。

```text
顺序 ['A', 'B'] 0.40s
并发 ['A', 'B'] 0.20s
阻塞 ['A', 'B'] 0.40s
```

顺序执行要等两次。并发执行时，两段等待重叠，总耗时接近较慢的那一次。阻塞组又回到了约 0.4 秒，下一节看看原因。

## 常见错误

**在协程中使用阻塞调用**　`time.sleep` 让事件循环所在线程睡眠，另一个任务也只能等。模拟等待用 `await asyncio.sleep(0.2)`。同步 I/O 库没有异步接口时，可以考虑 `await asyncio.to_thread(sync_call, arg)`。

**创建后忘记等待**　单写 `fetch("A")` 不会把请求发出去，还可能产生协程未被等待的警告。需要结果时用 `await`，要提前调度可用 `asyncio.create_task`，保留任务引用并处理结果。

**忽略数据依赖**　如果第二次检索必须使用第一次返回的文档 ID，就得先拿到 ID。把两次请求直接放进 `gather` 无法满足这个顺序。

## 动手练习

在电脑上改动对比实验。把两处 `0.2` 都换成 `0.3 if name == "A" else 0.1`，让 A 等 0.3 秒、B 等 0.1 秒。

- 先写下三组耗时的预测值，再执行脚本核对。
- 在 `return name` 前加上 `print("结束", name)`，比较完成顺序和结果列表的顺序。
- 把 B 换成依赖 A 返回内容的任务。此时该怎样组织两次调用？

## 自测与解析

在并发组里，B 先完成。结果列表的第一项是什么？为什么阻塞组即使用了 `gather` 也没有加速？

---

**核对结果**　第一项仍是 A。并发组约 0.3 秒，B 先结束，结果按传入顺序排列。顺序组和阻塞组都约 0.4 秒。

**解释**　阻塞组中的 A 调用 `time.sleep` 时占住了事件循环线程，B 无法开始。只有 A 返回后，B 才能执行它的等待。

如果 B 依赖 A 的结果，先用 `a = await fetch("A")` 拿到数据，再把 `a` 传给下一个协程。找出真正独立的请求，才有并发的空间。
