"""Step 0 Complete Variant Matrix Runner: 20 algorithm variants x 3 languages (Python, Java, C++)."""

import json
import sys
from pathlib import Path
from typing import Dict, List

ROOT = Path(__file__).resolve().parents[3]
API_DIR = ROOT / "api"
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from backend.app.execution.runner import execute_code

OUT_PATH = Path(__file__).resolve().parent / "variant_traces.json"

VARIANTS: List[Dict[str, str]] = [
    # ─── 1. bfs_adj_list ─────────────────────────────────────────────────────
    {
        "id": "bfs_adj_list_py",
        "variant": "bfs_adj_list",
        "category": "graphs",
        "language": "python",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """from collections import deque

def bfs(adj, start):
    visited = set([start])
    q = deque([start])
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in adj.get(u, []):
            if v not in visited:
                visited.add(v)
                q.append(v)
    return order

adj = {0: [1, 2], 1: [0, 3], 2: [0], 3: [1]}
print(bfs(adj, 0))
""",
    },
    {
        "id": "bfs_adj_list_java",
        "variant": "bfs_adj_list",
        "category": "graphs",
        "language": "java",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < 4; i++) adj.add(new ArrayList<>());
        adj.get(0).add(1); adj.get(0).add(2);
        adj.get(1).add(0); adj.get(1).add(3);
        adj.get(2).add(0);
        adj.get(3).add(1);
        boolean[] vis = new boolean[4];
        Queue<Integer> q = new LinkedList<>();
        q.add(0); vis[0] = true;
        List<Integer> order = new ArrayList<>();
        while (!q.isEmpty()) {
            int u = q.poll();
            order.add(u);
            for (int v : adj.get(u)) {
                if (!vis[v]) { vis[v] = true; q.add(v); }
            }
        }
        System.out.println(order);
    }
}
""",
    },
    {
        "id": "bfs_adj_list_cpp",
        "variant": "bfs_adj_list",
        "category": "graphs",
        "language": "cpp",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """#include <iostream>
#include <vector>
#include <queue>
using namespace std;

int main() {
    vector<vector<int>> adj = {{1, 2}, {0, 3}, {0}, {1}};
    vector<bool> vis(4, false);
    queue<int> q;
    q.push(0); vis[0] = true;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        cout << u << " ";
        for (int v : adj[u]) {
            if (!vis[v]) { vis[v] = true; q.push(v); }
        }
    }
    return 0;
}
""",
    },

    # ─── 2. bfs_adj_matrix ───────────────────────────────────────────────────
    {
        "id": "bfs_adj_matrix_py",
        "variant": "bfs_adj_matrix",
        "category": "graphs",
        "language": "python",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """from collections import deque

mat = [
    [0, 1, 1, 0],
    [1, 0, 0, 1],
    [1, 0, 0, 0],
    [0, 1, 0, 0],
]
n = len(mat)
vis = [False] * n
q = deque([0])
vis[0] = True
order = []
while q:
    u = q.popleft()
    order.append(u)
    for v in range(n):
        if mat[u][v] == 1 and not vis[v]:
            vis[v] = True
            q.append(v)
print(order)
""",
    },
    {
        "id": "bfs_adj_matrix_java",
        "variant": "bfs_adj_matrix",
        "category": "graphs",
        "language": "java",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        int[][] mat = {
            {0, 1, 1, 0},
            {1, 0, 0, 1},
            {1, 0, 0, 0},
            {0, 1, 0, 0}
        };
        int n = mat.length;
        boolean[] vis = new boolean[n];
        Queue<Integer> q = new LinkedList<>();
        q.add(0); vis[0] = true;
        List<Integer> order = new ArrayList<>();
        while (!q.isEmpty()) {
            int u = q.poll();
            order.add(u);
            for (int v = 0; v < n; v++) {
                if (mat[u][v] == 1 && !vis[v]) {
                    vis[v] = true;
                    q.add(v);
                }
            }
        }
        System.out.println(order);
    }
}
""",
    },
    {
        "id": "bfs_adj_matrix_cpp",
        "variant": "bfs_adj_matrix",
        "category": "graphs",
        "language": "cpp",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """#include <iostream>
#include <vector>
#include <queue>
using namespace std;

int main() {
    vector<vector<int>> mat = {{0,1,1,0},{1,0,0,1},{1,0,0,0},{0,1,0,0}};
    vector<bool> vis(4, false);
    queue<int> q;
    q.push(0); vis[0] = true;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        cout << u << " ";
        for (int v = 0; v < 4; v++) {
            if (mat[u][v] == 1 && !vis[v]) { vis[v] = true; q.push(v); }
        }
    }
    return 0;
}
""",
    },

    # ─── 3. bfs_edge_list ────────────────────────────────────────────────────
    {
        "id": "bfs_edge_list_py",
        "variant": "bfs_edge_list",
        "category": "graphs",
        "language": "python",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """from collections import deque

def solve(n, edge_list):
    g = {i: [] for i in range(n)}
    for u, v in edge_list:
        g[u].append(v)
        g[v].append(u)
    vis = set([0])
    q = deque([0])
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for nxt in g[u]:
            if nxt not in vis:
                vis.add(nxt)
                q.append(nxt)
    return order

print(solve(4, [[0, 1], [0, 2], [1, 3]]))
""",
    },
    {
        "id": "bfs_edge_list_java",
        "variant": "bfs_edge_list",
        "category": "graphs",
        "language": "java",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        int n = 4;
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}};
        Map<Integer, List<Integer>> g = new HashMap<>();
        for (int i = 0; i < n; i++) g.put(i, new ArrayList<>());
        for (int[] e : edges) {
            g.get(e[0]).add(e[1]);
            g.get(e[1]).add(e[0]);
        }
        Set<Integer> vis = new HashSet<>();
        Queue<Integer> q = new LinkedList<>();
        q.add(0); vis.add(0);
        List<Integer> order = new ArrayList<>();
        while (!q.isEmpty()) {
            int u = q.poll();
            order.add(u);
            for (int nxt : g.get(u)) {
                if (!vis.contains(nxt)) { vis.add(nxt); q.add(nxt); }
            }
        }
        System.out.println(order);
    }
}
""",
    },
    {
        "id": "bfs_edge_list_cpp",
        "variant": "bfs_edge_list",
        "category": "graphs",
        "language": "cpp",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """#include <iostream>
#include <vector>
#include <queue>
using namespace std;

int main() {
    vector<pair<int,int>> edges = {{0,1},{0,2},{1,3}};
    vector<vector<int>> g(4);
    for (auto& e : edges) { g[e.first].push_back(e.second); g[e.second].push_back(e.first); }
    vector<bool> vis(4, false);
    queue<int> q; q.push(0); vis[0] = true;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        cout << u << " ";
        for (int nxt : g[u]) if (!vis[nxt]) { vis[nxt] = true; q.push(nxt); }
    }
    return 0;
}
""",
    },

    # ─── 4. bfs_string_labels ────────────────────────────────────────────────
    {
        "id": "bfs_string_labels_py",
        "variant": "bfs_string_labels",
        "category": "graphs",
        "language": "python",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """from collections import deque

network = {"A": ["B", "C"], "B": ["D"], "C": [], "D": [], "E": []}
vis = set(["A"])
q = deque(["A"])
order = []
while q:
    curr = q.popleft()
    order.append(curr)
    for nb in network[curr]:
        if nb not in vis:
            vis.add(nb)
            q.append(nb)
print(order)
""",
    },
    {
        "id": "bfs_string_labels_java",
        "variant": "bfs_string_labels",
        "category": "graphs",
        "language": "java",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        Map<String, List<String>> network = new HashMap<>();
        network.put("A", Arrays.asList("B", "C"));
        network.put("B", Arrays.asList("D"));
        network.put("C", new ArrayList<>());
        network.put("D", new ArrayList<>());
        network.put("E", new ArrayList<>());
        Set<String> vis = new HashSet<>();
        Queue<String> q = new LinkedList<>();
        q.add("A"); vis.add("A");
        List<String> order = new ArrayList<>();
        while (!q.isEmpty()) {
            String curr = q.poll();
            order.add(curr);
            for (String nb : network.get(curr)) {
                if (!vis.contains(nb)) { vis.add(nb); q.add(nb); }
            }
        }
        System.out.println(order);
    }
}
""",
    },
    {
        "id": "bfs_string_labels_cpp",
        "variant": "bfs_string_labels",
        "category": "graphs",
        "language": "cpp",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """#include <iostream>
#include <unordered_map>
#include <unordered_set>
#include <vector>
#include <queue>
#include <string>
using namespace std;

int main() {
    unordered_map<string, vector<string>> network = {{"A", {"B", "C"}}, {"B", {"D"}}, {"C", {}}, {"D", {}}, {"E", {}}};
    unordered_set<string> vis = {"A"};
    queue<string> q; q.push("A");
    while (!q.empty()) {
        string curr = q.front(); q.pop();
        cout << curr << " ";
        for (const auto& nb : network[curr]) if (!vis.count(nb)) { vis.insert(nb); q.push(nb); }
    }
    return 0;
}
""",
    },

    # ─── 5. bfs_incremental_isolated ─────────────────────────────────────────
    {
        "id": "bfs_incremental_isolated_py",
        "variant": "bfs_incremental_isolated",
        "category": "graphs",
        "language": "python",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """from collections import deque

g = {0: [], 1: [], 2: [], 3: [], 4: []}
g[0].append(1)
g[1].append(0)
g[0].append(2)
g[2].append(0)
vis = set([0])
q = deque([0])
while q:
    u = q.popleft()
    for v in g[u]:
        if v not in vis:
            vis.add(v)
            q.append(v)
print(sorted(vis))
""",
    },
    {
        "id": "bfs_incremental_isolated_java",
        "variant": "bfs_incremental_isolated",
        "category": "graphs",
        "language": "java",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        Map<Integer, List<Integer>> g = new HashMap<>();
        for (int i = 0; i < 5; i++) g.put(i, new ArrayList<>());
        g.get(0).add(1); g.get(1).add(0);
        g.get(0).add(2); g.get(2).add(0);
        // 3 and 4 remain isolated
        Set<Integer> vis = new HashSet<>();
        Queue<Integer> q = new LinkedList<>();
        q.add(0); vis.add(0);
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int v : g.get(u)) {
                if (!vis.contains(v)) { vis.add(v); q.add(v); }
            }
        }
        System.out.println(vis);
    }
}
""",
    },
    {
        "id": "bfs_incremental_isolated_cpp",
        "variant": "bfs_incremental_isolated",
        "category": "graphs",
        "language": "cpp",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """#include <iostream>
#include <vector>
#include <queue>
using namespace std;

int main() {
    vector<vector<int>> g(5);
    g[0].push_back(1); g[1].push_back(0);
    g[0].push_back(2); g[2].push_back(0);
    vector<bool> vis(5, false);
    queue<int> q; q.push(0); vis[0] = true;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        cout << u << " ";
        for (int v : g[u]) if (!vis[v]) { vis[v] = true; q.push(v); }
    }
    return 0;
}
""",
    },

    # ─── 6. bfs_1_indexed ────────────────────────────────────────────────────
    {
        "id": "bfs_1_indexed_py",
        "variant": "bfs_1_indexed",
        "category": "graphs",
        "language": "python",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """from collections import deque

net = {1: [2, 3], 2: [4], 3: [], 4: [], 5: []}
seen = set([1])
q = deque([1])
order = []
while q:
    u = q.popleft()
    order.append(u)
    for v in net[u]:
        if v not in seen:
            seen.add(v)
            q.append(v)
print(order)
""",
    },
    {
        "id": "bfs_1_indexed_java",
        "variant": "bfs_1_indexed",
        "category": "graphs",
        "language": "java",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        Map<Integer, List<Integer>> net = new HashMap<>();
        for (int i = 1; i <= 5; i++) net.put(i, new ArrayList<>());
        net.get(1).add(2); net.get(1).add(3);
        net.get(2).add(4);
        Set<Integer> seen = new HashSet<>();
        Queue<Integer> q = new LinkedList<>();
        q.add(1); seen.add(1);
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int v : net.get(u)) {
                if (!seen.contains(v)) { seen.add(v); q.add(v); }
            }
        }
        System.out.println(seen);
    }
}
""",
    },
    {
        "id": "bfs_1_indexed_cpp",
        "variant": "bfs_1_indexed",
        "category": "graphs",
        "language": "cpp",
        "expected_panel": "panel-graph",
        "expected_kind": "graph",
        "code": """#include <iostream>
#include <map>
#include <vector>
#include <queue>
#include <set>
using namespace std;

int main() {
    map<int, vector<int>> net = {{1,{2,3}},{2,{4}},{3,{}},{4,{}},{5,{}}};
    set<int> seen = {1};
    queue<int> q; q.push(1);
    while (!q.empty()) {
        int u = q.front(); q.pop();
        cout << u << " ";
        for (int v : net[u]) if (!seen.count(v)) { seen.insert(v); q.push(v); }
    }
    return 0;
}
""",
    },

    # ─── 7. tree_hand_built ──────────────────────────────────────────────────
    {
        "id": "tree_hand_built_py",
        "variant": "tree_hand_built",
        "category": "trees",
        "language": "python",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """from collections import deque

class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

root = TreeNode(1, TreeNode(2, TreeNode(4), TreeNode(5)), TreeNode(3))
q = deque([root])
res = []
while q:
    node = q.popleft()
    res.append(node.val)
    if node.left: q.append(node.left)
    if node.right: q.append(node.right)
print(res)
""",
    },
    {
        "id": "tree_hand_built_java",
        "variant": "tree_hand_built",
        "category": "trees",
        "language": "java",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """import java.util.*;

public class Main {
    static class Node {
        int val;
        Node left, right;
        Node(int v) { val = v; }
    }
    public static void main(String[] args) {
        Node root = new Node(1);
        root.left = new Node(2);
        root.right = new Node(3);
        root.left.left = new Node(4);
        Queue<Node> q = new LinkedList<>();
        q.add(root);
        List<Integer> out = new ArrayList<>();
        while (!q.isEmpty()) {
            Node cur = q.poll();
            out.add(cur.val);
            if (cur.left != null) q.add(cur.left);
            if (cur.right != null) q.add(cur.right);
        }
        System.out.println(out);
    }
}
""",
    },
    {
        "id": "tree_hand_built_cpp",
        "variant": "tree_hand_built",
        "category": "trees",
        "language": "cpp",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """#include <iostream>
#include <queue>
using namespace std;

struct Node {
    int val; Node* left; Node* right;
    Node(int v) : val(v), left(nullptr), right(nullptr) {}
};

int main() {
    Node* root = new Node(1);
    root->left = new Node(2);
    root->right = new Node(3);
    root->left->left = new Node(4);
    queue<Node*> q; q.push(root);
    while (!q.empty()) {
        Node* cur = q.front(); q.pop();
        cout << cur->val << " ";
        if (cur->left) q.push(cur->left);
        if (cur->right) q.push(cur->right);
    }
    return 0;
}
""",
    },

    # ─── 8. tree_bst_insert ──────────────────────────────────────────────────
    {
        "id": "tree_bst_insert_py",
        "variant": "tree_bst_insert",
        "category": "trees",
        "language": "python",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """class Node:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None

def insert(node, v):
    if node is None:
        return Node(v)
    if v < node.val:
        node.left = insert(node.left, v)
    else:
        node.right = insert(node.right, v)
    return node

root = None
for x in [5, 3, 7, 2, 4]:
    root = insert(root, x)
print(root.val)
""",
    },
    {
        "id": "tree_bst_insert_java",
        "variant": "tree_bst_insert",
        "category": "trees",
        "language": "java",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """public class Main {
    static class Node {
        int val; Node left, right;
        Node(int v) { val = v; }
    }
    static Node insert(Node node, int v) {
        if (node == null) return new Node(v);
        if (v < node.val) node.left = insert(node.left, v);
        else node.right = insert(node.right, v);
        return node;
    }
    public static void main(String[] args) {
        Node root = null;
        int[] vals = {5, 3, 7, 2, 4};
        for (int x : vals) root = insert(root, x);
        System.out.println(root.val);
    }
}
""",
    },
    {
        "id": "tree_bst_insert_cpp",
        "variant": "tree_bst_insert",
        "category": "trees",
        "language": "cpp",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """#include <iostream>
#include <vector>
using namespace std;

struct Node {
    int val; Node* left; Node* right;
    Node(int v) : val(v), left(nullptr), right(nullptr) {}
};

Node* insert(Node* node, int v) {
    if (!node) return new Node(v);
    if (v < node->val) node->left = insert(node->left, v);
    else node->right = insert(node->right, v);
    return node;
}

int main() {
    Node* root = nullptr;
    vector<int> vals = {5, 3, 7, 2, 4};
    for (int x : vals) root = insert(root, x);
    cout << root->val << endl;
    return 0;
}
""",
    },

    # ─── 9. tree_level_order_array ───────────────────────────────────────────
    {
        "id": "tree_level_order_array_py",
        "variant": "tree_level_order_array",
        "category": "trees",
        "language": "python",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """class Node:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None

def build_tree(arr):
    if not arr or arr[0] is None:
        return None
    nodes = [Node(x) if x is not None else None for x in arr]
    for i in range(len(arr)):
        if nodes[i] is not None:
            li, ri = 2 * i + 1, 2 * i + 2
            if li < len(arr): nodes[i].left = nodes[li]
            if ri < len(arr): nodes[i].right = nodes[ri]
    return nodes[0]

t = build_tree([1, 2, 3, None, 4])
print(t.val, t.left.right.val)
""",
    },
    {
        "id": "tree_level_order_array_java",
        "variant": "tree_level_order_array",
        "category": "trees",
        "language": "java",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """public class Main {
    static class Node {
        int val; Node left, right;
        Node(int v) { val = v; }
    }
    public static void main(String[] args) {
        Integer[] arr = {1, 2, 3, null, 4};
        Node[] nodes = new Node[arr.length];
        for (int i = 0; i < arr.length; i++) {
            if (arr[i] != null) nodes[i] = new Node(arr[i]);
        }
        for (int i = 0; i < arr.length; i++) {
            if (nodes[i] != null) {
                int li = 2 * i + 1, ri = 2 * i + 2;
                if (li < arr.length) nodes[i].left = nodes[li];
                if (ri < arr.length) nodes[i].right = nodes[ri];
            }
        }
        Node root = nodes[0];
        System.out.println(root.val + " " + root.left.right.val);
    }
}
""",
    },
    {
        "id": "tree_level_order_array_cpp",
        "variant": "tree_level_order_array",
        "category": "trees",
        "language": "cpp",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """#include <iostream>
#include <vector>
using namespace std;

struct Node {
    int val; Node* left; Node* right;
    Node(int v) : val(v), left(nullptr), right(nullptr) {}
};

int main() {
    vector<int> arr = {1, 2, 3, -1, 4};
    vector<Node*> nodes(arr.size(), nullptr);
    for (size_t i = 0; i < arr.size(); i++) if (arr[i] != -1) nodes[i] = new Node(arr[i]);
    for (size_t i = 0; i < arr.size(); i++) if (nodes[i]) {
        if (2*i+1 < arr.size()) nodes[i]->left = nodes[2*i+1];
        if (2*i+2 < arr.size()) nodes[i]->right = nodes[2*i+2];
    }
    Node* root = nodes[0];
    cout << root->val << endl;
    return 0;
}
""",
    },

    # ─── 10. tree_dict_or_map ────────────────────────────────────────────────
    {
        "id": "tree_dict_or_map_py",
        "variant": "tree_dict_or_map",
        "category": "trees",
        "language": "python",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """from collections import deque

tree = {
    "val": 1,
    "left": {"val": 2, "left": {"val": 4, "left": None, "right": None}, "right": None},
    "right": {"val": 3, "left": None, "right": None},
}
q = deque([tree])
out = []
while q:
    cur = q.popleft()
    out.append(cur["val"])
    if cur["left"]: q.append(cur["left"])
    if cur["right"]: q.append(cur["right"])
print(out)
""",
    },
    {
        "id": "tree_dict_or_map_java",
        "variant": "tree_dict_or_map",
        "category": "trees",
        "language": "java",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """import java.util.*;

public class Main {
    static Map<String, Object> node(int val, Map<String, Object> left, Map<String, Object> right) {
        Map<String, Object> m = new HashMap<>();
        m.put("val", val);
        m.put("left", left);
        m.put("right", right);
        return m;
    }
    @SuppressWarnings("unchecked")
    public static void main(String[] args) {
        Map<String, Object> tree = node(1, node(2, node(4, null, null), null), node(3, null, null));
        Queue<Map<String, Object>> q = new LinkedList<>();
        q.add(tree);
        List<Integer> out = new ArrayList<>();
        while (!q.isEmpty()) {
            Map<String, Object> cur = q.poll();
            out.add((Integer) cur.get("val"));
            if (cur.get("left") != null) q.add((Map<String, Object>) cur.get("left"));
            if (cur.get("right") != null) q.add((Map<String, Object>) cur.get("right"));
        }
        System.out.println(out);
    }
}
""",
    },
    {
        "id": "tree_dict_or_map_cpp",
        "variant": "tree_dict_or_map",
        "category": "trees",
        "language": "cpp",
        "expected_panel": "panel-tree",
        "expected_kind": "tree",
        "code": """#include <iostream>
#include <queue>
using namespace std;

struct TreeNode {
    int val; TreeNode* left; TreeNode* right;
};

int main() {
    TreeNode n4{4, nullptr, nullptr}, n2{2, &n4, nullptr}, n3{3, nullptr, nullptr}, root{1, &n2, &n3};
    queue<TreeNode*> q; q.push(&root);
    while (!q.empty()) {
        TreeNode* cur = q.front(); q.pop();
        cout << cur->val << " ";
        if (cur->left) q.push(cur->left);
        if (cur->right) q.push(cur->right);
    }
    return 0;
}
""",
    },

    # ─── 11. heap_library_min ────────────────────────────────────────────────
    {
        "id": "heap_library_min_py",
        "variant": "heap_library_min",
        "category": "heap",
        "language": "python",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """import heapq

h = []
for x in [5, 2, 8, 1, 4]:
    heapq.heappush(h, x)
out = []
while h:
    out.append(heapq.heappop(h))
print(out)
""",
    },
    {
        "id": "heap_library_min_java",
        "variant": "heap_library_min",
        "category": "heap",
        "language": "java",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        pq.add(5); pq.add(2); pq.add(8); pq.add(1); pq.add(4);
        List<Integer> out = new ArrayList<>();
        while (!pq.isEmpty()) {
            out.add(pq.poll());
        }
        System.out.println(out);
    }
}
""",
    },
    {
        "id": "heap_library_min_cpp",
        "variant": "heap_library_min",
        "category": "heap",
        "language": "cpp",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    priority_queue<int, vector<int>, greater<int>> pq;
    pq.push(5); pq.push(2); pq.push(8); pq.push(1);
    while (!pq.empty()) {
        cout << pq.top() << " ";
        pq.pop();
    }
    return 0;
}
""",
    },

    # ─── 12. heap_library_max ────────────────────────────────────────────────
    {
        "id": "heap_library_max_py",
        "variant": "heap_library_max",
        "category": "heap",
        "language": "python",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """import heapq

max_h = []
for x in [5, 2, 8, 1, 4]:
    heapq.heappush(max_h, -x)
out = []
while max_h:
    out.append(-heapq.heappop(max_h))
print(out)
""",
    },
    {
        "id": "heap_library_max_java",
        "variant": "heap_library_max",
        "category": "heap",
        "language": "java",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        PriorityQueue<Integer> pq = new PriorityQueue<>(Collections.reverseOrder());
        pq.add(5); pq.add(2); pq.add(8); pq.add(1); pq.add(4);
        List<Integer> out = new ArrayList<>();
        while (!pq.isEmpty()) {
            out.add(pq.poll());
        }
        System.out.println(out);
    }
}
""",
    },
    {
        "id": "heap_library_max_cpp",
        "variant": "heap_library_max",
        "category": "heap",
        "language": "cpp",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """#include <iostream>
#include <queue>
using namespace std;

int main() {
    priority_queue<int> pq;
    pq.push(5); pq.push(2); pq.push(8); pq.push(1);
    while (!pq.empty()) {
        cout << pq.top() << " ";
        pq.pop();
    }
    return 0;
}
""",
    },

    # ─── 13. heap_hand_written ───────────────────────────────────────────────
    {
        "id": "heap_hand_written_py",
        "variant": "heap_hand_written",
        "category": "heap",
        "language": "python",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """def push_val(arr, val):
    arr.append(val)
    i = len(arr) - 1
    while i > 0:
        p = (i - 1) // 2
        if arr[p] > arr[i]:
            arr[p], arr[i] = arr[i], arr[p]
            i = p
        else:
            break

def pop_min(arr):
    top = arr[0]
    arr[0] = arr[-1]
    arr.pop()
    i = 0
    n = len(arr)
    while True:
        l, r, sm = 2 * i + 1, 2 * i + 2, i
        if l < n and arr[l] < arr[sm]: sm = l
        if r < n and arr[r] < arr[sm]: sm = r
        if sm == i: break
        arr[i], arr[sm] = arr[sm], arr[i]
        i = sm
    return top

data = []
for v in [5, 2, 8, 1, 4]:
    push_val(data, v)
print(pop_min(data), pop_min(data))
""",
    },
    {
        "id": "heap_hand_written_java",
        "variant": "heap_hand_written",
        "category": "heap",
        "language": "java",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """import java.util.*;

public class Main {
    static void pushVal(List<Integer> arr, int val) {
        arr.add(val);
        int i = arr.size() - 1;
        while (i > 0) {
            int p = (i - 1) / 2;
            if (arr.get(p) > arr.get(i)) {
                int tmp = arr.get(p);
                arr.set(p, arr.get(i));
                arr.set(i, tmp);
                i = p;
            } else break;
        }
    }
    static int popMin(List<Integer> arr) {
        int top = arr.get(0);
        arr.set(0, arr.get(arr.size() - 1));
        arr.remove(arr.size() - 1);
        int i = 0, n = arr.size();
        while (true) {
            int l = 2 * i + 1, r = 2 * i + 2, sm = i;
            if (l < n && arr.get(l) < arr.get(sm)) sm = l;
            if (r < n && arr.get(r) < arr.get(sm)) sm = r;
            if (sm == i) break;
            int tmp = arr.get(i);
            arr.set(i, arr.get(sm));
            arr.set(sm, tmp);
            i = sm;
        }
        return top;
    }
    public static void main(String[] args) {
        List<Integer> data = new ArrayList<>();
        int[] vals = {5, 2, 8, 1, 4};
        for (int v : vals) pushVal(data, v);
        System.out.println(popMin(data) + " " + popMin(data));
    }
}
""",
    },
    {
        "id": "heap_hand_written_cpp",
        "variant": "heap_hand_written",
        "category": "heap",
        "language": "cpp",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """#include <iostream>
#include <vector>
using namespace std;

void pushVal(vector<int>& arr, int val) {
    arr.push_back(val);
    int i = (int)arr.size() - 1;
    while (i > 0) {
        int p = (i - 1) / 2;
        if (arr[p] > arr[i]) { swap(arr[p], arr[i]); i = p; }
        else break;
    }
}

int main() {
    vector<int> data;
    for (int v : {5, 2, 8, 1, 4}) pushVal(data, v);
    cout << data[0] << endl;
    return 0;
}
""",
    },

    # ─── 14. heap_sort ───────────────────────────────────────────────────────
    {
        "id": "heap_sort_py",
        "variant": "heap_sort",
        "category": "heap",
        "language": "python",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """def sift_down(a, n, i):
    largest = i
    l, r = 2 * i + 1, 2 * i + 2
    if l < n and a[l] > a[largest]: largest = l
    if r < n and a[r] > a[largest]: largest = r
    if largest != i:
        a[i], a[largest] = a[largest], a[i]
        sift_down(a, n, largest)

def heap_sort(a):
    n = len(a)
    for i in range(n // 2 - 1, -1, -1):
        sift_down(a, n, i)
    for end in range(n - 1, 0, -1):
        a[0], a[end] = a[end], a[0]
        sift_down(a, end, 0)
    return a

print(heap_sort([4, 10, 3, 5, 1]))
""",
    },
    {
        "id": "heap_sort_java",
        "variant": "heap_sort",
        "category": "heap",
        "language": "java",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """import java.util.*;

public class Main {
    static void siftDown(int[] a, int n, int i) {
        int largest = i;
        int l = 2 * i + 1, r = 2 * i + 2;
        if (l < n && a[l] > a[largest]) largest = l;
        if (r < n && a[r] > a[largest]) largest = r;
        if (largest != i) {
            int tmp = a[i]; a[i] = a[largest]; a[largest] = tmp;
            siftDown(a, n, largest);
        }
    }
    public static void main(String[] args) {
        int[] a = {4, 10, 3, 5, 1};
        int n = a.length;
        for (int i = n / 2 - 1; i >= 0; i--) siftDown(a, n, i);
        for (int end = n - 1; end > 0; end--) {
            int tmp = a[0]; a[0] = a[end]; a[end] = tmp;
            siftDown(a, end, 0);
        }
        System.out.println(Arrays.toString(a));
    }
}
""",
    },
    {
        "id": "heap_sort_cpp",
        "variant": "heap_sort",
        "category": "heap",
        "language": "cpp",
        "expected_panel": "panel-pq",
        "expected_kind": "pq",
        "code": """#include <iostream>
#include <vector>
using namespace std;

void siftDown(vector<int>& a, int n, int i) {
    int largest = i, l = 2 * i + 1, r = 2 * i + 2;
    if (l < n && a[l] > a[largest]) largest = l;
    if (r < n && a[r] > a[largest]) largest = r;
    if (largest != i) { swap(a[i], a[largest]); siftDown(a, n, largest); }
}

int main() {
    vector<int> a = {4, 10, 3, 5, 1};
    int n = a.size();
    for (int i = n / 2 - 1; i >= 0; i--) siftDown(a, n, i);
    for (int end = n - 1; end > 0; end--) { swap(a[0], a[end]); siftDown(a, end, 0); }
    for (int x : a) cout << x << " ";
    return 0;
}
""",
    },

    # ─── 15. matrix_spiral ───────────────────────────────────────────────────
    {
        "id": "matrix_spiral_py",
        "variant": "matrix_spiral",
        "category": "matrix_dp",
        "language": "python",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """mat = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
top, bottom, left, right = 0, len(mat) - 1, 0, len(mat[0]) - 1
res = []
while top <= bottom and left <= right:
    for c in range(left, right + 1):
        res.append(mat[top][c])
    top += 1
    for r in range(top, bottom + 1):
        res.append(mat[r][right])
    right -= 1
    if top <= bottom:
        for c in range(right, left - 1, -1):
            res.append(mat[bottom][c])
        bottom -= 1
    if left <= right:
        for r in range(bottom, top - 1, -1):
            res.append(mat[r][left])
        left += 1
print(res)
""",
    },
    {
        "id": "matrix_spiral_java",
        "variant": "matrix_spiral",
        "category": "matrix_dp",
        "language": "java",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        int[][] mat = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
        int top = 0, bottom = 2, left = 0, right = 2;
        List<Integer> res = new ArrayList<>();
        while (top <= bottom && left <= right) {
            for (int c = left; c <= right; c++) res.add(mat[top][c]);
            top++;
            for (int r = top; r <= bottom; r++) res.add(mat[r][right]);
            right--;
            if (top <= bottom) {
                for (int c = right; c >= left; c--) res.add(mat[bottom][c]);
                bottom--;
            }
            if (left <= right) {
                for (int r = bottom; r >= top; r--) res.add(mat[r][left]);
                left++;
            }
        }
        System.out.println(res);
    }
}
""",
    },
    {
        "id": "matrix_spiral_cpp",
        "variant": "matrix_spiral",
        "category": "matrix_dp",
        "language": "cpp",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<vector<int>> mat = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
    int top = 0, bottom = 2, left = 0, right = 2;
    vector<int> res;
    while (top <= bottom && left <= right) {
        for (int c = left; c <= right; c++) res.push_back(mat[top][c]);
        top++;
        for (int r = top; r <= bottom; r++) res.push_back(mat[r][right]);
        right--;
        if (top <= bottom) {
            for (int c = right; c >= left; c--) res.push_back(mat[bottom][c]);
            bottom--;
        }
        if (left <= right) {
            for (int r = bottom; r >= top; r--) res.push_back(mat[r][left]);
            left++;
        }
    }
    for (int x : res) cout << x << " ";
    return 0;
}
""",
    },

    # ─── 16. matrix_rotate ───────────────────────────────────────────────────
    {
        "id": "matrix_rotate_py",
        "variant": "matrix_rotate",
        "category": "matrix_dp",
        "language": "python",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """mat = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
n = len(mat)
for i in range(n):
    for j in range(i + 1, n):
        mat[i][j], mat[j][i] = mat[j][i], mat[i][j]
for row in mat:
    row.reverse()
print(mat)
""",
    },
    {
        "id": "matrix_rotate_java",
        "variant": "matrix_rotate",
        "category": "matrix_dp",
        "language": "java",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        int[][] mat = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
        int n = mat.length;
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {
                int tmp = mat[i][j]; mat[i][j] = mat[j][i]; mat[j][i] = tmp;
            }
        }
        for (int i = 0; i < n; i++) {
            int l = 0, r = n - 1;
            while (l < r) {
                int tmp = mat[i][l]; mat[i][l] = mat[i][r]; mat[i][r] = tmp;
                l++; r--;
            }
        }
        System.out.println(Arrays.deepToString(mat));
    }
}
""",
    },
    {
        "id": "matrix_rotate_cpp",
        "variant": "matrix_rotate",
        "category": "matrix_dp",
        "language": "cpp",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    vector<vector<int>> mat = {{1,2,3},{4,5,6},{7,8,9}};
    int n = mat.size();
    for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) swap(mat[i][j], mat[j][i]);
    for (auto& row : mat) reverse(row.begin(), row.end());
    cout << mat[0][0] << endl;
    return 0;
}
""",
    },

    # ─── 17. matrix_zigzag ───────────────────────────────────────────────────
    {
        "id": "matrix_zigzag_py",
        "variant": "matrix_zigzag",
        "category": "matrix_dp",
        "language": "python",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """mat = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
rows, cols = len(mat), len(mat[0])
res = []
for d in range(rows + cols - 1):
    if d % 2 == 0:
        r = min(d, rows - 1)
        c = d - r
        while r >= 0 and c < cols:
            res.append(mat[r][c])
            r -= 1; c += 1
    else:
        c = min(d, cols - 1)
        r = d - c
        while c >= 0 and r < rows:
            res.append(mat[r][c])
            r += 1; c -= 1
print(res)
""",
    },
    {
        "id": "matrix_zigzag_java",
        "variant": "matrix_zigzag",
        "category": "matrix_dp",
        "language": "java",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """import java.util.*;

public class Main {
    public static void main(String[] args) {
        int[][] mat = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
        int rows = mat.length, cols = mat[0].length;
        List<Integer> res = new ArrayList<>();
        for (int d = 0; d < rows + cols - 1; d++) {
            if (d % 2 == 0) {
                int r = Math.min(d, rows - 1), c = d - r;
                while (r >= 0 && c < cols) { res.add(mat[r][c]); r--; c++; }
            } else {
                int c = Math.min(d, cols - 1), r = d - c;
                while (c >= 0 && r < rows) { res.add(mat[r][c]); r++; c--; }
            }
        }
        System.out.println(res);
    }
}
""",
    },
    {
        "id": "matrix_zigzag_cpp",
        "variant": "matrix_zigzag",
        "category": "matrix_dp",
        "language": "cpp",
        "expected_panel": "panel-matrix",
        "expected_kind": "matrix",
        "code": """#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<vector<int>> mat = {{1,2,3},{4,5,6},{7,8,9}};
    int rows = 3, cols = 3;
    vector<int> res;
    for (int d = 0; d < rows + cols - 1; d++) {
        if (d % 2 == 0) {
            int r = min(d, rows - 1), c = d - r;
            while (r >= 0 && c < cols) { res.push_back(mat[r][c]); r--; c++; }
        } else {
            int c = min(d, cols - 1), r = d - c;
            while (c >= 0 && r < rows) { res.push_back(mat[r][c]); r++; c--; }
        }
    }
    for (int x : res) cout << x << " ";
    return 0;
}
""",
    },

    # ─── 18. recursion_factorial ─────────────────────────────────────────────
    {
        "id": "recursion_factorial_py",
        "variant": "recursion_factorial",
        "category": "recursion",
        "language": "python",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

print(factorial(4))
""",
    },
    {
        "id": "recursion_factorial_java",
        "variant": "recursion_factorial",
        "category": "recursion",
        "language": "java",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """public class Main {
    int factorial(int n) {
        if (n <= 1) return 1;
        return n * factorial(n - 1);
    }
    public static void main(String[] args) {
        Main obj = new Main();
        System.out.println(obj.factorial(4));
    }
}
""",
    },
    {
        "id": "recursion_factorial_cpp",
        "variant": "recursion_factorial",
        "category": "recursion",
        "language": "cpp",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """#include <iostream>
using namespace std;

int factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}

int main() {
    cout << factorial(4) << endl;
    return 0;
}
""",
    },

    # ─── 19. recursion_fibonacci ─────────────────────────────────────────────
    {
        "id": "recursion_fibonacci_py",
        "variant": "recursion_fibonacci",
        "category": "recursion",
        "language": "python",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)

print(fib(4))
""",
    },
    {
        "id": "recursion_fibonacci_java",
        "variant": "recursion_fibonacci",
        "category": "recursion",
        "language": "java",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """public class Main {
    static int fib(int n) {
        if (n <= 1) return n;
        return fib(n - 1) + fib(n - 2);
    }
    public static void main(String[] args) {
        System.out.println(fib(4));
    }
}
""",
    },
    {
        "id": "recursion_fibonacci_cpp",
        "variant": "recursion_fibonacci",
        "category": "recursion",
        "language": "cpp",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """#include <iostream>
using namespace std;

int fib(int n) {
    if (n <= 1) return n;
    return fib(n - 1) + fib(n - 2);
}

int main() {
    cout << fib(4) << endl;
    return 0;
}
""",
    },

    # ─── 20. recursion_sum_digits ────────────────────────────────────────────
    {
        "id": "recursion_sum_digits_py",
        "variant": "recursion_sum_digits",
        "category": "recursion",
        "language": "python",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """def sum_digits(n):
    if n < 10:
        return n
    return (n % 10) + sum_digits(n // 10)

print(sum_digits(1234))
""",
    },
    {
        "id": "recursion_sum_digits_java",
        "variant": "recursion_sum_digits",
        "category": "recursion",
        "language": "java",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """public class Main {
    static int sumDigits(int n) {
        if (n < 10) return n;
        return (n % 10) + sumDigits(n / 10);
    }
    public static void main(String[] args) {
        System.out.println(sumDigits(1234));
    }
}
""",
    },
    {
        "id": "recursion_sum_digits_cpp",
        "variant": "recursion_sum_digits",
        "category": "recursion",
        "language": "cpp",
        "expected_panel": "panel-callStack",
        "expected_kind": "callStack",
        "code": """#include <iostream>
using namespace std;

int sumDigits(int n) {
    if (n < 10) return n;
    return (n % 10) + sumDigits(n / 10);
}

int main() {
    cout << sumDigits(1234) << endl;
    return 0;
}
""",
    },
]


def main() -> None:
    results = {}
    for item in VARIANTS:
        try:
            res = execute_code(item["language"], item["code"], timeout=20)
            steps = [
                s.model_dump() if hasattr(s, "model_dump") else dict(s)
                for s in (res.trace_steps or [])
            ]
            exec_status = res.status
            stdout = res.stdout
            stderr = res.stderr
        except Exception as exc:
            steps = []
            exec_status = f"exception:{type(exc).__name__}"
            stdout = ""
            stderr = str(exc)

        kinds_seen = set()
        max_frames = 0
        has_tree = False
        has_graph = False
        for st in steps:
            if st.get("tree_view"):
                has_tree = True
                kinds_seen.add("tree_view")
            if st.get("linked_list_view"):
                kinds_seen.add("linked_list_view")
            if st.get("graph_view"):
                has_graph = True
                kinds_seen.add("graph_view")
            ds = st.get("data_structure")
            if ds:
                kinds_seen.add(f"ds:{ds}")
            frames = st.get("call_stack") or []
            if len(frames) > max_frames:
                max_frames = len(frames)

        results[item["id"]] = {
            **item,
            "exec_status": exec_status,
            "stdout": stdout,
            "stderr": stderr,
            "step_count": len(steps),
            "kinds_seen": sorted(kinds_seen),
            "max_frames": max_frames,
            "has_tree": has_tree,
            "has_graph": has_graph,
            "trace_steps": steps,
        }
        print(
            f"{item['id']:32s} | lang={item['language']:6s} | status={exec_status:11s} | steps={len(steps):3d} | frames={max_frames}",
            flush=True,
        )

    OUT_PATH.write_text(json.dumps(results), encoding="utf-8")
    print(f"Wrote {len(results)} variant traces to {OUT_PATH}")


if __name__ == "__main__":
    main()
