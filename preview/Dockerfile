FROM ubuntu:24.04@sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09

COPY botnames-preview /usr/local/bin/botnames-preview
COPY site /site

USER 65534:65534
EXPOSE 8000
ENTRYPOINT ["/usr/local/bin/botnames-preview", "/site", "8000", "--container"]
