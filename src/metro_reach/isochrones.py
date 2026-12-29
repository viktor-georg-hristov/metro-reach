import heapq


def reachable(graph, source, cutoff):
    finished = {}
    to_visit = [(0, source)]
    while to_visit:
        distance, place = heapq.heappop(to_visit)
        if place in finished:
            continue
        elif distance > cutoff:
            break
        finished[place] = distance
        for neighbour, streets in graph[place].items():
            metres = min(s["length"] for s in streets.values())
            counter = distance + metres
            heapq.heappush(to_visit, (counter, neighbour))
    return finished