import java.util.*;

public class Main {

    static void bfs(int start, ArrayList<ArrayList<Integer>> adj,
                    int vertices) {

        boolean[] visited = new boolean[vertices];

        Queue<Integer> q = new LinkedList<>();

        visited[start] = true;
        q.add(start);

        while (!q.isEmpty()) {

            int node = q.poll();

            System.out.print(node + " ");

            for (int neighbour : adj.get(node)) {

                if (!visited[neighbour]) {

                    visited[neighbour] = true;
                    q.add(neighbour);
                }
            }
        }
    }

    public static void main(String[] args) {

        int vertices = 6;

        ArrayList<ArrayList<Integer>> adj =
                new ArrayList<>();

        // Create adjacency list
        for (int i = 0; i < vertices; i++) {
            adj.add(new ArrayList<>());
        }

        // Add edges (undirected graph)
        adj.get(0).add(1);
        adj.get(0).add(2);

        adj.get(1).add(0);
        adj.get(1).add(3);
        adj.get(1).add(4);

        adj.get(2).add(0);
        adj.get(2).add(5);

        adj.get(3).add(1);
        adj.get(4).add(1);
        adj.get(5).add(2);

        System.out.println("BFS Traversal:");

        bfs(0, adj, vertices);
    }
}
