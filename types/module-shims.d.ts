declare module "expo" {
  export function registerRootComponent(component: any): void;
}

declare module "@react-navigation/native" {
  export const NavigationContainer: any;
}

declare module "@tanstack/react-query" {
  export class QueryClient {
    constructor(config?: unknown);
    invalidateQueries(options: unknown): Promise<void>;
    setQueryData(key: readonly unknown[], data: unknown): void;
    removeQueries(options: unknown): void;
    prefetchQuery(options: unknown): Promise<void>;
  }

  export const QueryClientProvider: any;

  export function useQuery<TData = unknown>(options: unknown): { data: TData | undefined };
  export function useMutation<TData = unknown>(options: unknown): { mutate: (...args: any[]) => void; data: TData | undefined };
  export function useQueryClient(): QueryClient;
}
