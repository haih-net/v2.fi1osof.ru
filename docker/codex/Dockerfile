# syntax=docker/dockerfile:1

# Режим поставки Codex:
#   npm    — установка опубликованного пакета @openai/codex (обычный режим);
#   source — сборка из исходников по SHA (тяжёлый режим для разработки).
# Режим выбирается при сборке: --build-arg CODEX_INSTALL_MODE=source|npm.
ARG CODEX_INSTALL_MODE=npm

FROM rust:1.95.0-bookworm AS builder-source
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates git python3 pkg-config libssl-dev libcap-dev libasound2-dev \
    clang libclang-dev cmake protobuf-compiler \
    && rm -rf /var/lib/apt/lists/*
ARG CODEX_REVISION=727283cea5ba30e8cf8bbac6b68a03a4d91cf1b7
WORKDIR /src/codex
RUN test "${#CODEX_REVISION}" -eq 40 \
    && printf '%s' "$CODEX_REVISION" | grep -Eq '^[0-9a-f]{40}$' \
    && git init . \
    && git remote add origin https://github.com/openai/codex.git \
    && git fetch --depth=1 origin "$CODEX_REVISION" \
    && git checkout --detach FETCH_HEAD \
    && test "$(git rev-parse HEAD)" = "$CODEX_REVISION"
COPY build.py /usr/local/lib/codex-build.py
ARG TARGETARCH
ENV CARGO_TARGET_DIR=/cache/target
RUN --mount=type=cache,id=codex-cargo-registry,target=/usr/local/cargo/registry,sharing=locked \
    --mount=type=cache,id=codex-cargo-git,target=/usr/local/cargo/git,sharing=locked \
    --mount=type=cache,id=codex-v8-${TARGETARCH},target=/tmp/codex-package,sharing=locked \
    --mount=type=cache,id=codex-target-bookworm-rust1.95.0-${TARGETARCH},target=/cache/target,sharing=locked \
    python3 /usr/local/lib/codex-build.py

FROM node:22.22.3-bookworm-slim AS builder-npm
ARG CODEX_NPM_VERSION=0.177.4
ARG TARGETARCH
RUN set -eux; \
    test -n "${CODEX_NPM_VERSION}"; \
    npm install --global "@openai/codex@${CODEX_NPM_VERSION}"; \
    case "${TARGETARCH}" in \
      amd64) triple="x86_64-unknown-linux-musl" ;; \
      arm64) triple="aarch64-unknown-linux-musl" ;; \
      *) echo "CODEX_INSTALL_MODE=npm supports only amd64 and arm64, got ${TARGETARCH}" >&2; exit 1 ;; \
    esac; \
    vendor="$(dirname "$(find /usr/local/lib/node_modules/@openai -path "*/vendor/${triple}/codex-package.json" -print -quit)")"; \
    test -n "${vendor}"; \
    test -x "${vendor}/bin/codex"; \
    test -x "${vendor}/bin/codex-code-mode-host"; \
    mkdir -p "/out/vendor/${triple}"; \
    cp -a "${vendor}/bin" "${vendor}/codex-resources" "${vendor}/codex-path" "/out/vendor/${triple}/"

FROM debian:bookworm-slim AS runtime-base
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates bubblewrap libssl3 libbz2-1.0 libzstd1 zlib1g libcap2 libasound2 \
    && rm -rf /var/lib/apt/lists/*
ENV CODEX_HOME=/codex/home
WORKDIR /codex/workspace
RUN mkdir -p /codex/home

FROM runtime-base AS runtime-source
ARG CODEX_REVISION=727283cea5ba30e8cf8bbac6b68a03a4d91cf1b7
LABEL org.opencontainers.image.source="https://github.com/openai/codex" \
    org.opencontainers.image.revision=$CODEX_REVISION
COPY --from=builder-source /out/ /usr/local/bin/
RUN codex --version && test -x /usr/local/bin/codex-code-mode-host \
    && ! ldd /usr/local/bin/codex /usr/local/bin/codex-code-mode-host | grep 'not found'

FROM runtime-base AS runtime-npm
ARG CODEX_NPM_VERSION=0.177.4
ARG TARGETARCH
LABEL org.opencontainers.image.source="https://github.com/openai/codex" \
    org.opencontainers.image.version=$CODEX_NPM_VERSION
COPY --from=builder-npm /out/ /opt/codex/
RUN set -eux; \
    case "${TARGETARCH}" in \
      amd64) triple="x86_64-unknown-linux-musl" ;; \
      arm64) triple="aarch64-unknown-linux-musl" ;; \
      *) echo "CODEX_INSTALL_MODE=npm supports only amd64 and arm64, got ${TARGETARCH}" >&2; exit 1 ;; \
    esac; \
    ln -s "/opt/codex/vendor/${triple}/bin/codex" /usr/local/bin/codex; \
    ln -s "/opt/codex/vendor/${triple}/bin/codex-code-mode-host" /usr/local/bin/codex-code-mode-host; \
    codex --version; \
    test -x /usr/local/bin/codex-code-mode-host; \
    ! ldd /usr/local/bin/codex /usr/local/bin/codex-code-mode-host 2>&1 | grep 'not found'

FROM runtime-${CODEX_INSTALL_MODE} AS final
ENTRYPOINT ["codex", "app-server", "--listen", "ws://0.0.0.0:4500", "--ws-auth", "capability-token", "--ws-token-file", "/codex/home/transport-token"]
