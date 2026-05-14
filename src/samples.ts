export const SAMPLE_PLAY = `- name: Demo play
  hosts: web
  become: true
  tasks:
    - name: Reach hosts
      ping:
    - name: Message
      debug:
        msg: "Hello from Ansible"
`

export const SAMPLE_INVENTORY = `all:
  children:
    web:
      hosts:
        app1:
        app2:
    db:
      hosts:
        db1:
      vars:
        postgres_port: 5432
`

export const SAMPLE_NESTED = `api:
  version: 2
  endpoints:
    - path: /health
      methods: [GET]
    - path: /users
      methods: [GET, POST]
      rate_limit:
        burst: 10
        refill_per_sec: 1
`
