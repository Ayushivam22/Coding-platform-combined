/**
 * Curated problem dataset with starter code templates for all supported languages.
 */

export const PROBLEMS = [
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "easy",
    tags: ["Array", "Hash Table"],
    description:
      'Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`.\n\nYou may assume that each input would have **exactly one solution**, and you may not use the same element twice.\n\nYou can return the answer in any order.',
    examples: [
      { id: 1, input: "2 7 11 15\n9", output: "0 1", explanation: "Because nums[0] + nums[1] == 9, we return 0 1." },
      { id: 2, input: "3 2 4\n6", output: "1 2", explanation: "Because nums[1] + nums[2] == 6, we return 1 2." },
      { id: 3, input: "3 3\n6", output: "0 1", explanation: "" },
    ],
    constraints: ["2 ≤ nums.length ≤ 10⁴", "-10⁹ ≤ nums[i] ≤ 10⁹", "-10⁹ ≤ target ≤ 10⁹", "Only one valid answer exists."],
    testcases: [
      { input: "2 7 11 15\n9", expectedOutput: "0 1" },
      { input: "3 2 4\n6", expectedOutput: "1 2" },
      { input: "3 3\n6", expectedOutput: "0 1" },
      { input: "1 5 8 10 14\n15", expectedOutput: "1 3" },
      { input: "-3 4 3 90\n0", expectedOutput: "0 2" },
    ],
    starterCode: {
      cpp: `#include <iostream>
#include <vector>
#include <unordered_map>
#include <sstream>
using namespace std;

pair<int,int> twoSum(const vector<int>& nums, int target) {
    unordered_map<int,int> seen;
    for (int i = 0; i < (int)nums.size(); ++i) {
        int complement = target - nums[i];
        if (seen.count(complement)) return {seen[complement], i};
        seen[nums[i]] = i;
    }
    return {-1,-1};
}

int main() {
    string line; getline(cin, line);
    stringstream ss(line);
    vector<int> nums; int v;
    while (ss >> v) nums.push_back(v);
    int target; cin >> target;
    auto [a,b] = twoSum(nums, target);
    cout << a << " " << b << endl;
}
`,
      c: `#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main() {
    char buf[4096]; fgets(buf, sizeof(buf), stdin);
    int nums[1000], n = 0;
    char *tok = strtok(buf, " \\t\\r\\n");
    while (tok) { nums[n++] = atoi(tok); tok = strtok(NULL, " \\t\\r\\n"); }
    int target; scanf("%d", &target);
    for (int i = 0; i < n; i++)
        for (int j = i+1; j < n; j++)
            if (nums[i]+nums[j]==target) { printf("%d %d\\n", i, j); return 0; }
    return 0;
}
`,
      python: `import sys
def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        if target - num in seen: return f"{seen[target-num]} {i}"
        seen[num] = i
    return "-1 -1"

lines = sys.stdin.read().strip().splitlines()
nums = list(map(int, lines[0].split()))
target = int(lines[1])
print(two_sum(nums, target))
`,
    },
  },
  {
    id: "valid-palindrome",
    title: "Valid Palindrome",
    difficulty: "easy",
    tags: ["Two Pointers", "String"],
    description:
      'A phrase is a **palindrome** if, after converting all uppercase letters into lowercase and removing all non-alphanumeric characters, it reads the same forward and backward.\n\nGiven a string `s`, return `true` if it is a palindrome, or `false` otherwise.',
    examples: [
      { id: 1, input: "A man, a plan, a canal: Panama", output: "true", explanation: '"amanaplanacanalpanama" is a palindrome.' },
      { id: 2, input: "race a car", output: "false", explanation: '"raceacar" is not a palindrome.' },
    ],
    constraints: ["1 ≤ s.length ≤ 2 × 10⁵", "s consists only of printable ASCII characters."],
    testcases: [
      { input: "A man, a plan, a canal: Panama", expectedOutput: "true" },
      { input: "race a car", expectedOutput: "false" },
      { input: "Was it a car or a cat I saw?", expectedOutput: "true" },
      { input: "tab a cat", expectedOutput: "false" },
    ],
    starterCode: {
      cpp: `#include <iostream>
#include <string>
#include <cctype>
using namespace std;

bool isPalindrome(const string& s) {
    int l = 0, r = s.size()-1;
    while (l < r) {
        while (l < r && !isalnum(s[l])) l++;
        while (l < r && !isalnum(s[r])) r--;
        if (tolower(s[l]) != tolower(s[r])) return false;
        l++; r--;
    }
    return true;
}

int main() {
    string line; getline(cin, line);
    cout << (isPalindrome(line) ? "true" : "false") << endl;
}
`,
      c: `#include <stdio.h>
#include <ctype.h>
#include <string.h>
int main() {
    char s[4096]; fgets(s, sizeof(s), stdin);
    s[strcspn(s, "\\r\\n")] = 0;
    int l = 0, r = strlen(s)-1;
    while (l < r) {
        while (l < r && !isalnum(s[l])) l++;
        while (l < r && !isalnum(s[r])) r--;
        if (tolower(s[l]) != tolower(s[r])) { printf("false\\n"); return 0; }
        l++; r--;
    }
    printf("true\\n"); return 0;
}
`,
      python: `import sys
s = sys.stdin.read().rstrip()
filtered = [ch.lower() for ch in s if ch.isalnum()]
print("true" if filtered == filtered[::-1] else "false")
`,
    },
  },
  {
    id: "maximum-subarray",
    title: "Maximum Subarray",
    difficulty: "medium",
    tags: ["Array", "Dynamic Programming"],
    description:
      "Given an integer array `nums`, find the subarray with the largest sum, and return its sum.\n\nA **subarray** is a contiguous non-empty sequence of elements within an array.",
    examples: [
      { id: 1, input: "-2 1 -3 4 -1 2 1 -5 4", output: "6", explanation: "The subarray [4,-1,2,1] has the largest sum 6." },
      { id: 2, input: "1", output: "1", explanation: "" },
      { id: 3, input: "5 4 -1 7 8", output: "23", explanation: "" },
    ],
    constraints: ["1 ≤ nums.length ≤ 10⁵", "-10⁴ ≤ nums[i] ≤ 10⁴"],
    testcases: [
      { input: "-2 1 -3 4 -1 2 1 -5 4", expectedOutput: "6" },
      { input: "1", expectedOutput: "1" },
      { input: "5 4 -1 7 8", expectedOutput: "23" },
      { input: "-1 -2 -3 -4", expectedOutput: "-1" },
    ],
    starterCode: {
      cpp: `#include <iostream>
#include <vector>
#include <algorithm>
#include <sstream>
using namespace std;

int main() {
    string line; getline(cin, line);
    stringstream ss(line);
    vector<int> nums; int x;
    while (ss >> x) nums.push_back(x);
    int maxS = nums[0], cur = nums[0];
    for (size_t i = 1; i < nums.size(); ++i) {
        cur = max(nums[i], cur + nums[i]);
        maxS = max(maxS, cur);
    }
    cout << maxS << endl;
}
`,
      c: `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int mx(int a,int b){return a>b?a:b;}
int main() {
    char buf[4096]; fgets(buf, sizeof(buf), stdin);
    int nums[1000], n=0;
    char *t=strtok(buf," \\t\\r\\n");
    while(t){nums[n++]=atoi(t);t=strtok(NULL," \\t\\r\\n");}
    int ms=nums[0],c=nums[0];
    for(int i=1;i<n;i++){c=mx(nums[i],c+nums[i]);ms=mx(ms,c);}
    printf("%d\\n",ms);
}
`,
      python: `import sys
nums = list(map(int, sys.stdin.read().split()))
ms = cur = nums[0]
for x in nums[1:]:
    cur = max(x, cur + x)
    ms = max(ms, cur)
print(ms)
`,
    },
  },
  {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "easy",
    tags: ["String", "Stack"],
    description:
      "Given a string `s` containing just the characters `'('`, `')'`, `'{'`, `'}'`, `'['` and `']'`, determine if the input string is valid.\n\nAn input string is valid if:\n1. Open brackets must be closed by the same type of brackets.\n2. Open brackets must be closed in the correct order.\n3. Every close bracket has a corresponding open bracket of the same type.",
    examples: [
      { id: 1, input: "()", output: "true", explanation: "" },
      { id: 2, input: "()[]{}", output: "true", explanation: "" },
      { id: 3, input: "(]", output: "false", explanation: "" },
    ],
    constraints: ["1 ≤ s.length ≤ 10⁴", "s consists of parentheses only '()[]{}'."],
    testcases: [
      { input: "()", expectedOutput: "true" },
      { input: "()[]{}", expectedOutput: "true" },
      { input: "(]", expectedOutput: "false" },
      { input: "([)]", expectedOutput: "false" },
      { input: "{[]}", expectedOutput: "true" },
    ],
    starterCode: {
      cpp: `#include <iostream>
#include <string>
#include <stack>
using namespace std;

bool isValid(const string& s) {
    stack<char> st;
    for (char c : s) {
        if (c=='('||c=='{'||c=='[') st.push(c);
        else {
            if (st.empty()) return false;
            char t = st.top(); st.pop();
            if ((c==')' && t!='(') || (c=='}' && t!='{') || (c==']' && t!='[')) return false;
        }
    }
    return st.empty();
}

int main() { string s; cin >> s; cout << (isValid(s)?"true":"false") << endl; }
`,
      c: `#include <stdio.h>
#include <string.h>
int main() {
    char s[10000]; scanf("%s", s);
    char st[10000]; int top=-1;
    for(int i=0;s[i];i++){
        char c=s[i];
        if(c=='('||c=='{'||c=='[') st[++top]=c;
        else { if(top<0){printf("false\\n");return 0;}
            char t=st[top--];
            if((c==')'&&t!='(')||(c=='}'&&t!='{')||(c==']'&&t!='['))
                {printf("false\\n");return 0;}
        }
    }
    printf("%s\\n",top<0?"true":"false");
}
`,
      python: `import sys
s = sys.stdin.read().strip()
stack = []
m = {')':'(','}':'{',']':'['}
for c in s:
    if c in '({[': stack.append(c)
    elif c in m:
        if not stack or stack.pop()!=m[c]: print("false"); exit()
print("true" if not stack else "false")
`,
    },
  },
  {
    id: "reverse-array",
    title: "Reverse an Array",
    difficulty: "easy",
    tags: ["Array", "Two Pointers"],
    description: "Given an array of integers, reverse the elements and print the resulting array separated by spaces.",
    examples: [
      { id: 1, input: "1 2 3 4 5", output: "5 4 3 2 1", explanation: "" },
      { id: 2, input: "42 100", output: "100 42", explanation: "" },
    ],
    constraints: ["1 ≤ nums.length ≤ 10⁵", "-10⁹ ≤ nums[i] ≤ 10⁹"],
    testcases: [
      { input: "1 2 3 4 5", expectedOutput: "5 4 3 2 1" },
      { input: "42 100", expectedOutput: "100 42" },
      { input: "7", expectedOutput: "7" },
      { input: "-5 0 10 -20", expectedOutput: "-20 10 0 -5" },
    ],
    starterCode: {
      cpp: `#include <iostream>
#include <vector>
#include <algorithm>
#include <sstream>
using namespace std;
int main() {
    string line; getline(cin, line);
    stringstream ss(line);
    vector<int> v; int x;
    while(ss>>x) v.push_back(x);
    reverse(v.begin(),v.end());
    for(size_t i=0;i<v.size();++i)
        cout<<v[i]<<(i+1==v.size()?"\\n":" ");
}
`,
      c: `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int main() {
    char buf[4096]; fgets(buf, sizeof(buf), stdin);
    int a[1000], n=0;
    char *t=strtok(buf," \\t\\r\\n");
    while(t){a[n++]=atoi(t);t=strtok(NULL," \\t\\r\\n");}
    for(int i=n-1;i>=0;i--) printf("%d%s",a[i],i?" ":"\\n");
}
`,
      python: `import sys
tokens = sys.stdin.read().split()
tokens.reverse()
print(" ".join(tokens))
`,
    },
  },
];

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
    printf("Hello from ProjectX Judge!\\n");

    char buffer[256];
    if (fgets(buffer, sizeof(buffer), stdin)) {
        printf("You entered: %s", buffer);
    }
    return 0;
}
`,
  python: `import sys

print("Hello from ProjectX Judge!")
user_input = sys.stdin.read().strip()
if user_input:
    print(f"You entered: {user_input}")
`,
};
