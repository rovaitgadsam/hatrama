const SPREADSHEET_ID='1iEWDzOscED4As21pb4vy8cNIL5PxPTTO';
const SHEET_NAME='רחובות נהריה';
function doGet(){return HtmlService.createHtmlOutputFromFile('Index').setTitle('שיבוץ תלמידים | חלוקת רחובות נהריה');}
function getInitialData(){
 const ss=SpreadsheetApp.openById(SPREADSHEET_ID);
 const sheet=ss.getSheetByName(SHEET_NAME)||ss.getSheets()[0];
 const values=sheet.getDataRange().getDisplayValues();
 const rows=[];
 for(let i=1;i<values.length;i++){
  const r=values[i]; if(!r.some(v=>String(v).trim())) continue;
  rows.push({id:i+1,row:i+1,page:r[0]||'',city:r[1]||'',neighborhood:r[2]||'',streets:r[3]||'',homes:Number(String(r[4]||'').replace(/[^0-9.]/g,''))||0,students:r[5]||''});
 }
 const assignments={};
 rows.forEach(r=>{if(String(r.students).trim())assignments[r.id]={name:'שיבוץ',leader:'',students:r.students};});
 return {rows,assignments,groups:[],updatedAt:new Date().toISOString()};
}
function saveAssignment(id,a,z){
 const ss=SpreadsheetApp.openById(SPREADSHEET_ID);
 const sheet=ss.getSheetByName(SHEET_NAME)||ss.getSheets()[0];
 const row=Number(id);
 if(row<2||row>sheet.getLastRow())throw new Error('שורה לא תקינה');
 sheet.getRange(row,6).setValue(a.students||'');
 return {success:true};
}
function removeAssignment(id){
 const ss=SpreadsheetApp.openById(SPREADSHEET_ID),sheet=ss.getSheetByName(SHEET_NAME)||ss.getSheets()[0];
 sheet.getRange(Number(id),6).clearContent();return {success:true};
}
function clearAssignments(){
 const ss=SpreadsheetApp.openById(SPREADSHEET_ID),sheet=ss.getSheetByName(SHEET_NAME)||ss.getSheets()[0];
 if(sheet.getLastRow()>1)sheet.getRange(2,6,sheet.getLastRow()-1,1).clearContent();return {success:true};
}