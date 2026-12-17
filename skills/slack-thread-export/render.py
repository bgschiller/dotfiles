import argparse
import datetime as dt
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, urlparse


def reference(value):
    url = urlparse(value)
    if not (url.hostname or '').endswith('.slack.com'):
        return None
    match = re.fullmatch(r'/archives/([A-Z0-9]+)/p(\d+)', url.path)
    if match:
        return match[1], match[2]
    match = re.fullmatch(r'/client/[A-Z0-9]+/([A-Z0-9]+)/(\d+\.\d+)', url.path)
    return (match[1], match[2].replace('.', '')) if match else None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['links', 'render'])
    parser.add_argument('scratch', type=Path, help='Directory containing only thread capture JSON files')
    parser.add_argument('output', type=Path, nargs='?')
    args = parser.parse_args()
    threads, messages, links = {}, {}, {}
    for path in sorted(args.scratch.glob('*.json')):
        thread = json.loads(path.read_text())
        channel, root = re.fullmatch(r'([A-Z0-9]+)-(\d+\.\d+)-thread-list-Thread', thread['id']).groups()
        expected = int(re.search(r'(\d+) repl(?:y|ies)', thread['label'])[1]) + 1
        rows = thread['rows']
        assert len({row['ts'] for row in rows}) == len(rows) == expected and rows[0]['ts'] == root, f'{path}: incomplete capture (got {len(rows)}, expected {expected})'
        filename = f'{channel}-p{root.replace(".", "")}.md'
        threads[filename] = channel, root, thread
        for row in rows:
            messages[channel, row['ts'].replace('.', '')] = filename
            for url in row['links']:
                if ref := reference(url):
                    # Prefer query context that identifies the parent of a linked reply.
                    if ref not in links or 'thread_ts' in parse_qs(urlparse(url).query):
                        links[ref] = url
    unresolved = [url for ref, url in links.items() if ref not in messages]
    if args.command == 'links':
        print(json.dumps(unresolved, indent=2))
        return
    if not args.output or not threads:
        parser.error('render requires an output directory and at least one verified capture')

    def localize(match, filename):
        ref = reference(match[1])
        if ref not in messages:
            return match[0]
        target = messages[ref]
        return f']({"" if target == filename else "./" + target}#p{ref[1]})'

    args.output.mkdir(parents=True, exist_ok=True)
    for filename, (channel, root, thread) in threads.items():
        path = args.output / filename
        label = re.search(r'Thread in (.*?) \(', thread['label'])
        heading = f'#{label[1]}' if label else channel
        parts = [f'# Slack thread in {heading}', f'Source: [Slack](https://app.slack.com/archives/{channel}/p{root.replace(".", "")}) · {len(thread["rows"])-1} replies']
        author = None
        for row in thread['rows']:
            author = row['author'] or author
            seconds = int(row['ts'].split('.')[0])
            timestamp = dt.datetime.fromtimestamp(seconds, dt.timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')
            body = re.sub(r'\]\(<(https?://[^>]+)>\)', lambda m: localize(m, filename), row['body'])
            parts.append(f'<a id="p{row["ts"].replace(".", "")}"></a>\n\n## {author or "Unknown sender"} · {timestamp}\n\n{body}')
        text = '\n\n'.join(parts) + '\n'
        if path.exists() and path.read_text() == text:
            pass
        else:
            with path.open('x') as f:
                f.write(text)
        print(f'{path}: {len(thread["rows"])} messages')
    for url in unresolved:
        print(f'Unresolved: {url}')


if __name__ == '__main__':
    main()
