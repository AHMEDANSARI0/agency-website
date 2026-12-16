import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import {BeforeAfterWorkflowCompare} from "@/components/sections/BeforeAfterWorkflowCompare";

describe("Homepage introductory outcomes area",()=>{
 it("retains the keyboard-aware comparison and its three modes",()=>{
  const html=renderToStaticMarkup(<BeforeAfterWorkflowCompare/>);for(const value of ['Select business process to compare','Before and after comparison view mode','Manual (Before)','Automated (After)','Before vs. After'])expect(html).toContain(value);
 });
});
