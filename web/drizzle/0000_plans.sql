CREATE TABLE plans (
 owner TEXT NOT NULL,
 id TEXT NOT NULL,
 title TEXT NOT NULL,
 payload TEXT NOT NULL,
 created INTEGER NOT NULL,
 PRIMARY KEY(owner,id)
);
