"""
Quicksort with a choice of pivot strategy.
Student: Ariz Huseynov
Project: Data Structures and Algorithms Research Project

Features
- Lomuto partition scheme (pivot is moved to the end first)
- Pivot strategies: "first", "middle", "last", "random", "median3"
- A comparison counter, so we can see why the worst case is O(n^2)

NOTE (AI use): AI tools were used only to explain the idea and to help
debug the comparison counter. The structure and logic were written and
checked by the student.
"""

import random


def choose_pivot_index(a, low, high, strategy):
    """Return the index of the pivot inside a[low..high]."""
    if strategy == "first":
        return low
    if strategy == "last":
        return high
    if strategy == "middle":
        return (low + high) // 2
    if strategy == "random":
        return random.randint(low, high)
    if strategy == "median3":
        mid = (low + high) // 2
        # Sort three candidates by value and take the middle one.
        trio = sorted([(a[low], low), (a[mid], mid), (a[high], high)])
        return trio[1][1]
    raise ValueError("Unknown strategy: " + strategy)


def partition(a, low, high, strategy, stats):
    """Lomuto partition. Returns the final index of the pivot."""
    # 1. Pick a pivot and move it to the end of the current part.
    p = choose_pivot_index(a, low, high, strategy)
    a[p], a[high] = a[high], a[p]
    pivot = a[high]

    # i marks the last position of the "<= pivot" group.
    i = low - 1
    for j in range(low, high):          # scan every other element
        stats["comparisons"] += 1
        if a[j] <= pivot:               # small value: move it to the left group
            i += 1
            a[i], a[j] = a[j], a[i]

    # 2. Put the pivot between the two groups: its final position.
    a[i + 1], a[high] = a[high], a[i + 1]
    return i + 1


def quicksort(a, low=0, high=None, strategy="random", stats=None):
    """Sort list a in place. Returns the stats dictionary."""
    if high is None:
        high = len(a) - 1
    if stats is None:
        stats = {"comparisons": 0}

    # Base case: zero or one element is already sorted.
    if low < high:
        pivot_pos = partition(a, low, high, strategy, stats)
        quicksort(a, low, pivot_pos - 1, strategy, stats)   # left part
        quicksort(a, pivot_pos + 1, high, strategy, stats)  # right part
    return stats


if __name__ == "__main__":
    # --- Sample input and output -------------------------------------
    data = [8, 3, 1, 7, 0, 10, 2]
    print("Input: ", data)
    result = data[:]
    quicksort(result, strategy="random")
    print("Output:", result)

    # --- One partition step, as in the slides ------------------------
    demo = [8, 3, 1, 7, 0, 10, 2]
    pos = partition(demo, 0, len(demo) - 1, "last", {"comparisons": 0})
    print("After one partition (pivot 2):", demo, "pivot index =", pos)

    # --- Worst case: sorted data, comparisons for each strategy ------
    n = 500
    sorted_data = list(range(n))
    print("\nSorted array, n =", n, "(n*(n-1)/2 =", n * (n - 1) // 2, ")")
    for s in ["first", "last", "middle", "median3", "random"]:
        copy = sorted_data[:]
        random.seed(1)
        stats = quicksort(copy, strategy=s)
        print(f"  pivot = {s:8s} comparisons = {stats['comparisons']}")
