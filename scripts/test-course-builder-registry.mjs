import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const migration=await readFile(new URL("../migrations/0182_course_builder_registry_key.sql",import.meta.url),"utf8");
test("course curriculum feature updates the registered course_builder module key",()=>{assert.match(migration,/WHERE module_key='course_builder'/);assert.doesNotMatch(migration,/WHERE module_key='course_creator'/);});
