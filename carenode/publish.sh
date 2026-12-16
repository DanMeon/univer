#!/usr/bin/env bash
# Publish the tarballs of one fork build: a directory written by pack-packages.mts (*.tgz, packages.json in
# publish order, SHA256SUMS) — the `univer-<version>` artifact of a carenode-release.yml run.
#
#   carenode/publish.sh publish <dir>    CI only (carenode-release.yml, npm trusted publishing over OIDC):
#                                        publish every tarball that is not on the registry yet, with provenance.
#                                        No maintainer step: the run publishes only after its comparisons pass.
#   carenode/publish.sh bootstrap <dir>  maintainer's machine, logged in to npm with 2FA: npm publish the tarballs
#                                        of packages that do not exist on the registry yet (trusted publishing
#                                        can only be configured for an existing package). Re-running skips
#                                        packages that exist.
#   carenode/publish.sh trust <dir>      maintainer's machine, logged in to npm with 2FA: allow carenode-release.yml
#                                        to publish every package, 1 second apart. npm keeps one trust
#                                        configuration per package and cannot change one, so an existing one is
#                                        revoked first and created again.
#   carenode/publish.sh verify <dir>     anyone: every package of the build is public at the build's version.
set -euo pipefail

DIST_TAG=latest
WORKFLOW_FILE=carenode-release.yml
REPOSITORY=DanMeon/univer
SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"

usage() {
    sed -n '2,16p' "$SELF" >&2
    exit 2
}

[[ $# -eq 2 && -d "$2" ]] || usage
command=$1
cd "$2"

if command -v sha256sum >/dev/null; then
    sha256sum --quiet -c SHA256SUMS
else
    shasum -a 256 --quiet -c SHA256SUMS
fi

# "<name> <version> <file>" per package, in publish order (dependencies first).
packages=$(node -e '
const m = JSON.parse(require("fs").readFileSync("packages.json", "utf8"));
for (const p of m.packages) console.log(`${p.name} ${p.version} ${p.file}`);
')

has_version() {
    [[ "$(npm view "$1@$2" version 2>/dev/null)" == "$2" ]]
}

has_package() {
    npm view "$1" name >/dev/null 2>&1
}

case "$command" in
    publish)
        [[ "${GITHUB_ACTIONS:-}" == "true" ]] || { echo "publish runs in carenode-release.yml only" >&2; exit 1; }
        published=0
        while read -r -u 3 name version file; do
            if has_version "$name" "$version"; then
                echo "skip $name@$version: already public"
                continue
            fi
            echo "publish $name@$version"
            # ^ --loglevel verbose: npm logs its trusted-publishing (OIDC) token exchange only at verbose, and
            #   1.5.2-carenode.10 was refused with a bare PUT 404 (error FRONTEND-15)
            npm publish "./$file" --access public --provenance --tag "$DIST_TAG" --loglevel verbose
            published=$((published + 1))
        done 3<<<"$packages"
        echo "published $published package(s)"
        ;;
    bootstrap)
        [[ -z "${CI:-}" ]] || { echo "bootstrap runs on a maintainer's machine, not in CI" >&2; exit 1; }
        echo "npm user: $(npm whoami)"
        published=0
        while read -r -u 3 name version file; do
            if has_package "$name"; then
                echo "skip $name: exists on the registry (later versions are published by CI)"
                continue
            fi
            echo "publish $name@$version"
            npm publish "./$file" --access public --tag "$DIST_TAG"
            published=$((published + 1))
        done 3<<<"$packages"
        echo "published $published package(s)"
        ;;
    trust)
        [[ -z "${CI:-}" ]] || { echo "trust runs on a maintainer's machine, not in CI" >&2; exit 1; }
        failed=()
        # ^ npm answers a trust command with EOTP when it needs 2FA and its output is not a terminal (the list
        #   below is captured), so one list call goes to the terminal first: it opens the browser 2FA, where
        #   "do not ask again for 5 minutes" lets the captured calls through. A run cut by that window ending
        #   reports the packages it missed; run it again.
        npm trust list "$(head -n 1 <<<"$packages" | cut -d ' ' -f 1)"
        while read -r -u 3 name _version _file; do
            # ^ every "id" in the JSON answer of `npm trust list` (one configuration today, any shape tolerated)
            if ! listed=$(npm trust list "$name" --json); then
                failed+=("$name")
                continue
            fi
            echo "$name trust list: $listed"
            ids=$(node -e '
const seen = [];
const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === "object") {
        if (typeof v.id === "string") seen.push(v.id);
        Object.values(v).forEach(walk);
    }
};
const text = require("fs").readFileSync(0, "utf8").trim();
walk(text ? JSON.parse(text) : []);
console.log([...new Set(seen)].join("\n"));
' <<<"$listed")
            revoke_failed=0
            for id in $ids; do
                echo "revoke $name trust $id"
                if ! npm trust revoke "$name" --id "$id"; then
                    revoke_failed=1
                fi
                sleep 1
            done
            if [[ $revoke_failed -eq 1 ]]; then
                failed+=("$name")
                continue
            fi
            echo "trust $name -> $REPOSITORY $WORKFLOW_FILE (publish)"
            if ! npm trust github "$name" --file "$WORKFLOW_FILE" --repository "$REPOSITORY" --allow-publish --yes; then
                failed+=("$name")
            fi
            sleep 1
        done 3<<<"$packages"
        if [[ ${#failed[@]} -gt 0 ]]; then
            echo "trust failed for: ${failed[*]}" >&2
            exit 1
        fi
        echo "trust: all configured"
        ;;
    verify)
        missing=()
        count=0
        while read -r -u 3 name version _file; do
            count=$((count + 1))
            if has_version "$name" "$version"; then
                echo "ok $name@$version"
            else
                echo "missing $name@$version"
                missing+=("$name@$version")
            fi
        done 3<<<"$packages"
        echo "verify: $((count - ${#missing[@]}))/$count public"
        [[ ${#missing[@]} -eq 0 ]]
        ;;
    *)
        usage
        ;;
esac
