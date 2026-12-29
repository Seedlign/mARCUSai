"""Makes a Kanban board on GitHub Projects, links tickets that wait for each other, and draws them as a map.

  python board.py new  --owner NAME --repo OWNER/REPO --title "My project" --weeks "Week 1 (1-7 Mar),Week 2 (8-14 Mar),Buffer"
  python board.py link --repo OWNER/REPO 8 2 3           ticket 8 waits for 2 and 3
  python board.py map  --repo OWNER/REPO --board 1       prints the map. Add --write 57 to put it in ticket 57

Needs only Python and the gh command, signed in with the `project` scope.
"""
import argparse, json, re, subprocess, sys

# Name, GitHub's name for the colour, what it means, and the same colour in the map: fill, border, text.
COLUMNS = [
    ('Backlog', 'GRAY', 'Not started', '#eaeef2', '#6e7781', '#1f2328'),
    ('In Progress', 'YELLOW', 'Someone is working on it', '#fff3c4', '#9e6a03', '#1f2328'),
    ('In Review', 'PURPLE', 'Pull request open, waiting for a teammate', '#e9dcff', '#8957e5', '#1f2328'),
    ('Blocked', 'RED', 'Stuck. The comment says why', '#ffd9d6', '#da3633', '#1f2328'),
    ('Done', 'GREEN', 'Finished', '#c9f0d1', '#238636', '#1f2328'),
]


def gh(*args, text=None):
    r = subprocess.run(['gh', *args], input=text, capture_output=True, text=True, encoding='utf8')
    if r.returncode:
        sys.exit(f"gh {' '.join(args[:3])} failed: {(r.stderr or r.stdout).strip()}")
    return r.stdout


def ask(query, **variables):
    out = json.loads(gh('api', 'graphql', '--input', '-', text=json.dumps({'query': query, 'variables': variables})))
    return out['data']


def new(a):
    # GitHub links a board only to a repo of the same owner. Checked first, so no half-made board is left behind.
    if a.repo and a.repo.split('/')[0].lower() != a.owner.lower():
        sys.exit(f'The board and the repo need the same owner: {a.owner} is not the owner of {a.repo}')
    same = [p for p in json.loads(gh('project', 'list', '--owner', a.owner, '--format', 'json', '-L', '200'))['projects'] if p['title'] == a.title]
    if same:
        sys.exit(f"There is already a board called {a.title}: {same[0]['url']}")
    p = json.loads(gh('project', 'create', '--owner', a.owner, '--title', a.title, '--format', 'json'))
    n = str(p['number'])
    print(f"Board {n}: {p['url']}", flush=True)
    d = ask('query($id:ID!){node(id:$id){... on ProjectV2{views(first:1){nodes{id}} field(name:"Status"){... on ProjectV2SingleSelectField{id}}}}}', id=p['id'])['node']
    ask('mutation($f:ID!,$o:[ProjectV2SingleSelectFieldOptionInput!]){updateProjectV2Field(input:{fieldId:$f,singleSelectOptions:$o}){clientMutationId}}',
        f=d['field']['id'], o=[{'name': c[0], 'color': c[1], 'description': c[2]} for c in COLUMNS])
    # The first view is a table. As a board, its columns are the Status field.
    ask('mutation($v:ID!){updateProjectV2View(input:{viewId:$v,name:"Kanban",layout:BOARD_LAYOUT}){clientMutationId}}', v=d['views']['nodes'][0]['id'])
    field = lambda name, kind, *more: gh('project', 'field-create', n, '--owner', a.owner, '--name', name, '--data-type', kind, *more)
    field('Priority', 'SINGLE_SELECT', '--single-select-options', 'P0,P1,P2')
    field('Hours', 'NUMBER')
    field('Week', 'SINGLE_SELECT', '--single-select-options', a.weeks)
    field('Start date', 'DATE')
    field('Target date', 'DATE')
    if a.repo:
        gh('project', 'link', n, '--owner', a.owner, '--repo', a.repo.split('/')[1])
    print('Ready')


def issue_id(repo, number):
    return json.loads(gh('issue', 'view', str(number), '-R', repo, '--json', 'id'))['id']


def link(a):
    me = issue_id(a.repo, a.ticket)
    have = {i['number'] for i in ask('query($id:ID!){node(id:$id){... on Issue{blockedBy(first:100){nodes{number}}}}}', id=me)['node']['blockedBy']['nodes']}
    for n in a.waits_for:
        if n not in have:
            ask('mutation($a:ID!,$b:ID!){addBlockedBy(input:{issueId:$a,blockingIssueId:$b}){clientMutationId}}', a=me, b=issue_id(a.repo, n))
        print(f'#{a.ticket} waits for #{n}')


def tickets(repo, board):
    """Every ticket on the board: number, title, column, and what it waits for."""
    owner, name = repo.split('/')
    found, after = [], None
    while True:
        page = ask('''query($o:String!,$r:String!,$c:String){repository(owner:$o,name:$r){issues(first:100,after:$c){pageInfo{hasNextPage endCursor}
          nodes{number title body blockedBy(first:50){nodes{number repository{nameWithOwner}}}
          projectItems(first:20){nodes{project{number} fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{name}}}}}}}}''', o=owner, r=name, c=after)['repository']['issues']
        for i in page['nodes']:
            on = [x for x in i['projectItems']['nodes'] if x['project']['number'] == board]
            if not on:
                continue
            waits = {b['number'] for b in i['blockedBy']['nodes'] if b['repository']['nameWithOwner'].lower() == repo.lower()}
            # Older tickets only say it in words: "Needs #7 and #11."
            for words in re.findall(r'\bNeeds ((?:#\d+(?:, and |, | and )?)+)', i['body'] or ''):
                waits |= {int(x) for x in re.findall(r'\d+', words)}
            found.append({'n': i['number'], 'title': i['title'], 'column': (on[0]['fieldValueByName'] or {}).get('name', 'Backlog'), 'waits': waits - {i['number']}})
        if not page['pageInfo']['hasNextPage']:
            return sorted(found, key=lambda t: t['n'])
        after = page['pageInfo']['endCursor']


def draw(all_, repo):
    here = {t['n'] for t in all_}
    names = [c[0] for c in COLUMNS]
    odd = sorted({t['column'] for t in all_} - set(names))
    if odd:
        sys.exit(f"The board has columns this map doesn't know: {', '.join(odd)}")
    arrows = [(w, t['n']) for t in all_ for w in sorted(t['waits']) if w in here]
    tied = {n for pair in arrows for n in pair}
    # Characters that Mermaid reads as code, written as its own number codes.
    safe = lambda s: re.sub(r'[^\w\s.,:/()\'!?+-]', lambda m: f'#{ord(m[0])};', s)
    node = lambda t: f"t{t['n']}[\"#35;{t['n']} {safe(t['title'])}\"]:::c{names.index(t['column'])}"
    lines = ['flowchart LR', *('  ' + node(t) for t in all_ if t['n'] in tied)]
    lines += [f'  t{a} --> t{b}' for a, b in arrows]
    alone = [t for t in all_ if t['n'] not in tied]
    if alone:
        lines += ['  subgraph alone["Not linked to another ticket"]', *('    ' + node(t) for t in alone),
                  # Unseen links, so they stand in rows and not in one long line.
                  *(f"    t{t['n']} ~~~ t{u['n']}" for t, u in zip(alone, alone[4:])), '  end']
    lines += [f"  click t{t['n']} href \"https://github.com/{repo}/issues/{t['n']}\"" for t in all_]
    lines += [f'  classDef c{i} fill:{c[3]},stroke:{c[4]},stroke-width:2px,color:{c[5]}' for i, c in enumerate(COLUMNS)]
    dots = ['⚪', '🟡', '🟣', '🔴', '🟢']
    count = lambda c: sum(t['column'] == c for t in all_)
    out = ['An arrow goes from a ticket to the one that waits for it. The colour is its column on the board.', '',
           ' · '.join(f'{d} {c} ({count(c)})' for d, c in zip(dots, names)), '', '```mermaid', *lines, '```', '']
    # GitHub shows the title and state of a ticket when its number is alone in a list.
    for d, c in zip(dots, names):
        if count(c):
            out += [f'### {d} {c}', *(f"- #{t['n']}" for t in all_ if t['column'] == c), '']
    return '\n'.join(out) + '\n_Drawn by `/tickets map`. Run it again after tickets move: changes made here by hand are lost._\n'


def map_(a):
    body = draw(tickets(a.repo, a.board), a.repo)
    if not a.write:
        sys.stdout.reconfigure(encoding='utf8')
        return print(body)
    old = json.loads(gh('issue', 'view', str(a.write), '-R', a.repo, '--json', 'body'))['body']
    if old.strip() and 'Drawn by `/tickets map`' not in old:
        sys.exit(f'#{a.write} holds something else, so it was left alone')
    gh('issue', 'edit', str(a.write), '-R', a.repo, '--body-file', '-', text=body)
    print(f'https://github.com/{a.repo}/issues/{a.write}')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(required=True)
    n = s.add_parser('new'); n.set_defaults(do=new)
    n.add_argument('--owner', required=True); n.add_argument('--repo'); n.add_argument('--title', required=True); n.add_argument('--weeks', required=True)
    l = s.add_parser('link'); l.set_defaults(do=link)
    l.add_argument('--repo', required=True); l.add_argument('ticket', type=int); l.add_argument('waits_for', type=int, nargs='+')
    m = s.add_parser('map'); m.set_defaults(do=map_)
    m.add_argument('--repo', required=True); m.add_argument('--board', type=int, required=True); m.add_argument('--write', type=int)
    a = p.parse_args(); a.do(a)


if __name__ == '__main__':
    main()
