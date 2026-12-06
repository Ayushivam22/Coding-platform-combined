/**
 * Curated problem dataset with starter code templates for all supported languages.
 */

export const PLAYGROUND_TEMPLATES = {
  cpp: `#include <iostream>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    cout << a + b;
    return 0;
}
`,
  c: `#include <stdio.h>

int main() {
    printf("Hello from CodeForge!\\n");

    char buffer[256];
    if (fgets(buffer, sizeof(buffer), stdin)) {
        printf("You entered: %s", buffer);
    }
    return 0;
}
`,
  python: `import sys

print("Hello from CodeForge!")
user_input = sys.stdin.read().strip()
if user_input:
    print(f"You entered: {user_input}")
`,
};
